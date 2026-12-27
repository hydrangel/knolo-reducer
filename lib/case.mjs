import { lstat, readFile, realpath } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { TextDecoder } from 'node:util'

const fileName = /^[a-z0-9][a-z0-9_-]{0,70}\.(?:md|txt)$/
const shortId = /^[a-zA-Z][a-zA-Z_0-9-]{0,30}$/
const isRecord = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const printable = v => typeof v === 'string' && v.trim().length > 0 &&
  v.length <= 512 && !/[\u0000-\u001f\u007f]/u.test(v) && v.isWellFormed()

function requireThat(ok, message) {
  if (!ok) throw new Error(message)
}

async function readText(path, cap) {
  const info = await lstat(path)
  requireThat(info.isFile() && info.size <= cap, 'Expected a small regular file at ' + basename(path))
  const bytes = await readFile(path)
  requireThat(bytes.length <= cap, 'File too large')
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replaceAll('\r\n', '\n')
  requireThat(text.trim() && !text.includes('\0'), 'Expected nonempty text in ' + basename(path))
  return text
}

function name(v) {
  requireThat(typeof v === 'string' && fileName.test(v) &&
    !/^(con|aux|nul|prn|com[0-9]|lpt[0-9])\./.test(v), 'Use a portable, lowercase .md or .txt basename')
  return v
}

function identified(items, max, where) {
  requireThat(Array.isArray(items) && items.length > 0 && items.length <= max,
    'Expected 1 to ' + max + ' ' + where)
  const seen = new Set()
  for (const item of items) {
    requireThat(isRecord(item) && typeof item.id === 'string' && shortId.test(item.id)
      && !seen.has(item.id.toLowerCase()), 'Missing, invalid or duplicate ID in ' + where)
    seen.add(item.id.toLowerCase())
  }
}

export async function loadCase(path) {
  const dir = await realpath(dirname(path))
  const spec = JSON.parse(await readText(path, 65536))
  requireThat(isRecord(spec) && printable(spec.title), 'A title is required')
  requireThat(Array.isArray(spec.base) && spec.base.length > 0 && spec.base.length <= 64, 'Expected 1 to 64 base documents')
  identified(spec.edits, 8, 'edits')
  identified(spec.checks, 12, 'checks')

  const pages = new Map()
  const touched = new Set()
  async function readPage(file) {
    return readText(join(dir, name(file)), 32768)
  }
  for (const page of spec.base) {
    requireThat(!pages.has(name(page)), 'Duplicate base page')
    pages.set(page, await readPage(page))
  }
  const edits = []
  for (const { id, label, files } of spec.edits) {
    requireThat(printable(label) && isRecord(files) && Object.keys(files).length > 0, 'Each edit needs a label and files')
    const targets = new Map()
    for (const [target, input] of Object.entries(files)) {
      requireThat(!touched.has(name(target)), 'Competing writes to ' + target)
      touched.add(target)
      requireThat(touched.size <= 64, 'Too many edited paths')
      if (input === null) {
        requireThat(pages.has(target), 'Cannot delete an absent document')
        targets.set(target, null)
      } else {
        const text = await readPage(input)
        requireThat(text !== pages.get(target), 'No change to ' + target)
        targets.set(target, text)
      }
    }
    edits.push({ id, label, targets })
  }
  const checks = spec.checks.map(({ id, query, limit, includes, source }) => {
    requireThat(printable(query) && printable(includes), 'Expected a query and literal snippet')
    requireThat(Number.isInteger(limit) && limit >= 1 && limit <= 8, 'Use an integer hit limit from 1 to 8')
    requireThat(Array.isArray(source) && source.length > 0 && source.length <= 64, 'Provide allowed source names')
    for (const page of source) {
      requireThat(pages.has(name(page)) || touched.has(page), 'Unknown source ' + page)
    }
    return { id, query, limit, includes, source }
  })
  const plan = { title: spec.title, pages, edits, checks }
  // Independent edits can be combined in any order. Empty corpora have no
  // Box image or query receipt, so exclude such experiments up front.
  for (let mask = 0; mask < 2 ** edits.length; mask++) {
    requireThat(applyEdits(plan, mask).size > 0, 'Every build needs at least one page')
  }
  return plan
}

export function applyEdits(plan, mask) {
  const pages = new Map(plan.pages)
  plan.edits.forEach(({ targets }, bit) => {
    if (!(mask & (1 << bit))) return
    for (const [path, text] of targets) {
      if (text === null) pages.delete(path)
      else pages.set(path, text)
    }
  })
  return pages
}
