import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { buildBox } from '@knolo/box'
import { mountKnowledgeImageV5 } from '@knolo/core'
import { KnoloOpenClawService } from '@knolo/tools'
import { applyEdits } from './case.mjs'
import { summarize } from './sets.mjs'

export async function inScratch(fn) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'knolo-reduce-')))
  try {
    return await fn(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

export async function build(plan, mask, root) {
  const output = join(root, 'build')
  const dir = join(root, 'cards')
  await mkdir(dir)
  const pages = applyEdits(plan, mask)
  for (const [file, text] of pages) {
    await writeFile(join(dir, file), text, { flag: 'wx' })
  }
  const config = {
    grokHome: root, output, agents: ['box'], agentId: 'box',
    scopes: { files: { roots: [dir] }, skills: { roots: [] }, memory: { roots: [] }, transcripts: { roots: [] } },
  }
  const pins = await buildBox(config)
  if (pins.skipped.length || !pins.scopes.files) throw new Error('Incomplete files image')
  const { sha256, stateRoot } = pins.scopes.files
  const imagePath = join(output, 'files.v5')
  const image = mountKnowledgeImageV5(await readFile(imagePath))
  const sources = sourceMap(image)
  const covered = new Set(sources.values())
  if (covered.size !== pages.size || [...pages.keys()].some(file => !covered.has(file))) {
    throw new Error('At least one page did not produce a chunk')
  }
  const configPath = join(output, 'knolo-mcp-shared.json')
  const mount = JSON.parse(await readFile(configPath, 'utf8'))
  return { config, configPath, imagePath, mount, sha256, stateRoot, sources }
}

export function sourceMap(image) {
  const map = new Map()
  for (const obj of image.objects) {
    if (obj.kind !== 'chunk') continue
    if (!obj.meta.path.startsWith('cards/')) throw new Error('Unexpected source path')
    map.set(obj.id, obj.meta.path.slice('cards/'.length))
  }
  return map
}

export function evaluate(query, actual, context) {
  const [receipt] = actual.receipts
  if (actual.receipts.length !== 1 || receipt.stateRoot !== context.stateRoot ||
      receipt.imageId !== 'files' || actual.hits.length > query.limit) {
    throw new Error('Wrong mount or hit limit')
  }
  const hits = actual.hits.map(hit => {
    const file = context.sources.get(hit.objectId)
    if (!file || hit.receiptId !== receipt.receiptId || hit.stateRoot !== receipt.stateRoot ||
      hit.resultRoot !== receipt.resultRoot || hit.planRoot !== receipt.planRoot) {
      throw new Error('Hit does not belong to this search')
    }
    // The two header lines belong to Box. An excerpt must contain the
    // requested text in the body of the same hit in an allowed source.
    const sep = hit.excerpt.indexOf('\n\n')
    const found = sep >= 0 && hit.excerpt.slice(sep + 2).includes(query.includes)
    return { file, objectId: hit.objectId, start: hit.start, end: hit.end,
      qualifies: query.source.includes(file) && found }
  })
  return {
    id: query.id, pass: hits.some(h => h.qualifies), match: receipt.match,
    planRoot: receipt.planRoot, resultRoot: receipt.resultRoot, hits,
  }
}

async function runMask(plan, mask, root, passages) {
  const ctx = await build(plan, mask, root)
  const service = await KnoloOpenClawService.create(ctx.mount)
  const checks = []
  for (const check of plan.checks) {
    const res = await service.search({ query: check.query, limit: check.limit }, { agentId: 'box' })
    checks.push(evaluate(check, res, ctx))
    if (passages) {
      for (const hit of res.hits) {
        const key = hit.objectId + '/' + hit.start + '/' + hit.end
        if (Object.hasOwn(passages, key) && passages[key] !== hit.excerpt) {
          throw new Error('One object and byte range returned different excerpts')
        }
        passages[key] = hit.excerpt
      }
    }
  }
  return { mask, sha256: ctx.sha256, stateRoot: ctx.stateRoot, checks }
}

export async function sweep(plan, { excerpts = false } = {}) {
  const rows = []
  const passages = excerpts ? Object.create(null) : null
  for (let mask = 0; mask < 2 ** plan.edits.length; mask++) {
    rows.push(await inScratch(root => runMask(plan, mask, root, passages)))
  }
  const report = summarize(plan, rows)
  return excerpts ? { ...report, passages } : report
}
