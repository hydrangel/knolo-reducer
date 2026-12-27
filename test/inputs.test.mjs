import assert from 'node:assert/strict'
import { symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import test from 'node:test'
import { applyEdits, loadCase } from '../lib/case.mjs'
import { evaluate, inScratch } from '../lib/experiment.mjs'
import { render } from '../lib/report.mjs'

const example = () => ({
  title: 'Fixture',
  base: ['alpha.md', 'beta.md'],
  edits: [
    { id: 'remove', label: 'Remove', files: { 'alpha.md': null } },
    { id: 'move', label: 'Revise', files: { 'beta.md': 'revision.md' } },
  ],
  checks: [{ id: 'lookup', query: 'window', limit: 1, source: ['beta.md'], includes: 'new' }],
})
async function fixture(run) {
  return inScratch(async root => {
    const path = join(root, 'case.json')
    await writeFile(join(root, 'alpha.md'), 'first')
    await writeFile(join(root, 'beta.md'), 'old')
    await writeFile(join(root, 'revision.md'), 'new\r\nline')
    const load = async spec => {
      await writeFile(path, JSON.stringify(spec))
      return loadCase(path)
    }
    await run(root, load)
  })
}

test('replacement and deletion leave the base intact and normalize CRLF', () =>
  fixture(async (_, load) => {
    const p = await load(example())
    assert.deepEqual([...applyEdits(p, 3)], [['beta.md', 'new\nline']])
    assert.deepEqual([...applyEdits(p, 0)], [['alpha.md', 'first'], ['beta.md', 'old']])
  }))

test('rejects unknown paths, duplicate edits, invalid limits and partial specs', () =>
  fixture(async (_, load) => {
    for (const change of [
      s => { s.base[0] = '../private.md' },
      s => { s.base[0] = 'nul.txt' },
      s => { s.base[0] = '.env' },
      s => { s.edits[1].files['alpha.md'] = 'revision.md' },
      s => { s.edits[0].files = { 'absent.md': null } },
      s => { s.edits[1].files['beta.md'] = null },
      s => { s.edits[1].files['beta.md'] = '../else.md' },
      s => { s.edits[1].files['beta.md'] = 'beta.md' },
      s => { s.edits[1].id = 'REMOVE' },
      s => { s.edits = new Array(9).fill(s.edits[0]) },
      s => { s.checks[0].limit = 2.5 },
      s => { s.checks[0].source = ['never.md'] },
      s => { s.checks[0].includes = ' ' },
      s => { s.checks = [] },
    ]) {
      const spec = example()
      change(spec)
      await assert.rejects(load(spec))
    }
  }))

test('rejects invalid UTF-8 and oversize pages', () =>
  fixture(async (root, load) => {
    const path = join(root, 'alpha.md')
    await writeFile(path, Uint8Array.of(0xff))
    await assert.rejects(load(example()), /utf-8/i)
    await writeFile(path, 'x'.repeat(32769))
    await assert.rejects(load(example()), /small regular file/)
  }))

test('explicit page inputs cannot be symlinks', async t =>
  fixture(async (root, load) => {
    try {
      await symlink('beta.md', join(root, 'alias.md'))
    } catch (e) {
      if (e.code === 'EPERM') return t.skip('symlink creation unavailable')
      throw e
    }
    const spec = example()
    spec.edits[1].files['beta.md'] = 'alias.md'
    await assert.rejects(load(spec), /regular file/)
  }))

test('source and text must qualify in the same body, never just in the header', () => {
  const req = { ...example().checks[0], limit: 2 }
  const ctx = { stateRoot: 'r', sources: new Map([['1', 'alpha.md'], ['2', 'beta.md']]) }
  const rec = { imageId: 'files', stateRoot: 'r', receiptId: 'q', resultRoot: 'result', planRoot: 'plan' }
  const hits = [
    { ...rec, objectId: '1', excerpt: 'source: alpha.md\n\nnew' },
    { ...rec, objectId: '2', excerpt: 'source: new\n\nold' },
  ]
  const check = () => evaluate(req, { receipts: [rec], hits }, ctx)
  assert.equal(check().pass, false)
  hits[1].excerpt += ' new'
  assert.equal(check().pass, true)
  hits[0].stateRoot = 'other'
  assert.throws(check, /belong/)
})

test('literal report strings stay data in the offline viewer', async () => {
  const title = '</script><b>$&</b>'
  const page = await render({ title })
  assert.equal(page.includes(title), false)
  const payload = page.split('id="data">')[1].split('</script>')[0]
  assert.equal(JSON.parse(payload).title, title)
})
