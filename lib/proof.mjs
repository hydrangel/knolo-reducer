import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { exportBox } from '@knolo/box'
import { build, evaluate, inScratch } from './experiment.mjs'
import { childEnv, searchViaMcp } from './wire.mjs'

const run = promisify(execFile)
const cli = fileURLToPath(import.meta.resolve('@knolo/cli/bin/knolo.mjs'))
const readJson = async path => JSON.parse(await readFile(path, 'utf8'))
export const writeJson = (path, data) =>
  writeFile(path, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' })

async function receipt(cwd, ...args) {
  const { stdout } = await run(process.execPath, [cli, 'receipt', ...args], {
    cwd, env: childEnv(cwd), timeout: 20000, windowsHide: true,
  })
  return JSON.parse(stdout)
}

export async function verifyOne(root, bundlePath, imagePath, row, check, hitReport) {
  const [verify, cite] = await Promise.all(['verify', 'cite'].map(action =>
    receipt(root, action, bundlePath, '--pack', imagePath)))
  const envelope = await readJson(bundlePath)
  const { receipt: record } = envelope
  const { queryResult } = record
  assert.equal(verify.ok, true)
  assert.equal(verify.integrity, 'record-and-replay')
  assert.equal(verify.decision, 'allow')
  assert.equal(verify.redactedCaller, true)
  assert.equal(verify.stateRoot, row.stateRoot)
  assert.equal(verify.byteSha256, row.sha256)
  assert.equal(verify.receiptId, record.receiptId)
  assert.equal(cite.version, 'knolo-verified-answer-v1')
  assert.deepEqual(cite.pack, { stateRoot: row.stateRoot, byteSha256: row.sha256 })
  assert.equal(record.caller, undefined)
  assert.equal(record.query, check.query)
  assert.equal(record.match, hitReport.match)
  assert.equal(record.imageId, 'files')
  assert.equal(queryResult.plan.limit, check.limit)
  assert.equal(queryResult.planRoot, hitReport.planRoot)
  assert.equal(queryResult.resultRoot, hitReport.resultRoot)
  assert.deepEqual(record.returned, hitReport.hits.map(({ objectId, start, end }) => ({ objectId, start, end })))
  assert.deepEqual(queryResult.hits.map(h => h.objectId), hitReport.hits.map(h => h.objectId))
  return { id: check.id, verify, cite }
}

// Run the same query through a separate MCP process and require agreement
// with the tools library before exporting any receipt for this state.
async function recordState(plan, row, dir, root) {
  const ctx = await build(plan, row.mask, root)
  assert.equal(ctx.sha256, row.sha256)
  assert.equal(ctx.stateRoot, row.stateRoot)
  const exported = join(root, 'share')
  const published = await exportBox({
    config: ctx.config, out: exported, license: 'Apache-2.0', scopes: ['files'],
  })
  assert.equal(published.ok, true)
  assert.deepEqual(published.findings, [])
  assert.deepEqual(published.overrides, [])
  assert.equal(published.images.length, 1)
  assert.equal(published.images[0].sha256, row.sha256)
  await mkdir(dir)
  const imagePath = join(dir, 'files.v5')
  // Box's local export report contains an absolute path. Ship the image only.
  await copyFile(join(exported, 'files.v5'), imagePath)
  const outputs = await searchViaMcp(ctx, plan.checks)
  const records = []
  for (const [index, actual] of outputs.entries()) {
    const check = plan.checks[index]
    const expected = row.checks[index]
    assert.deepEqual(evaluate(check, actual, ctx), expected, 'MCP and local search disagree')
    const bundle = join(dir, check.id + '.receipt.json')
    const result = await receipt(root, 'export', actual.receipts[0].receiptId,
      '--config', ctx.configPath, '--out', bundle, '--redact')
    assert.equal(result.ok, true)
    records.push(await verifyOne(root, bundle, imagePath, row, check, expected))
  }
  await writeJson(join(dir, 'commands.json'), records)
}

export async function saveEvidence(plan, report, directory, masks) {
  if (!masks.length || new Set(masks).size !== masks.length ||
      masks.some(m => !Number.isInteger(m) || m < 0 || m > report.full)) {
    throw new Error('Choose distinct, in-range masks')
  }
  const out = resolve(directory)
  await mkdir(out)
  for (const mask of masks) {
    await inScratch(root => recordState(plan, report.rows[mask], join(out, String(mask)), root))
  }
  await writeJson(join(out, 'pins.json'), masks.map(mask => {
    const { sha256, stateRoot } = report.rows[mask]
    return { mask, sha256, stateRoot }
  }))
}
