import test from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile, writeFile } from 'node:fs/promises'
import { checkExamples } from '../bin/examples.mjs'
import { loadCase } from '../lib/case.mjs'
import { inScratch, sweep } from '../lib/experiment.mjs'
import { saveEvidence } from '../lib/proof.mjs'
import { childEnv } from '../lib/wire.mjs'

const run = promisify(execFile)
const demo = fileURLToPath(new URL('../demo/case.json', import.meta.url))
const bin = fileURLToPath(new URL('../bin/reduce.mjs', import.meta.url))
const plan = await loadCase(demo)
const demoReport = await sweep(plan)

test('every recipe runs against both benches and the duplicate minute', () => {
  const values = checkExamples()
  assert.equal(Object.keys(values).length, 9)
  assert.equal(values.intervals[3], 9)
  assert.equal(values.batches[3], 19)
})

test('separate changes pass but the full release misses the row-wise total', () => {
  const report = demoReport
  assert.equal(report.rows.length, 16)
  assert.deepEqual(report.checks.map(c => c.failures), [[3], [6], []])
  assert.deepEqual(report.rollbacks, [2, 5])
  assert.deepEqual(report.rows[15].checks[1].hits.map(h => h.file), ['value-window.md', 'last-value-window.md'])
  assert.deepEqual(report.rows[15].checks.map(c => c.pass), [true, false, true])
  assert.deepEqual(report.rows[11].checks.map(c => c.pass), [false, true, true])
  assert.equal(report.rows[13].checks.every(c => c.pass), true)
  assert.equal(report.passages, undefined)
})

test('query returning no hits still has a recorded outcome', () =>
  inScratch(async root => {
    await writeFile(join(root, 'one.md'), '# Only\nA record for this test.\n')
    await writeFile(join(root, 'two.md'), '# Second\nAnother page.\n')
    await writeFile(join(root, 'case.json'), JSON.stringify({
      title: 'Missing', base: ['one.md'],
      edits: [{ id: 'Two', label: 'Add', files: { 'two.md': 'two.md' } }],
      checks: [{ id: 'q', query: 'unmatchedword', limit: 1, source: ['two.md'], includes: 'Another' }],
    }))
    const report = await sweep(await loadCase(join(root, 'case.json')))
    assert.equal(report.rows[1].checks[0].match, 'none')
    assert.equal(report.rows[1].checks[0].hits.length, 0)
    assert.deepEqual(report.rollbacks, [])
  }))

test('the release passes receipt replay while its second check fails', { timeout: 60000 }, () =>
  inScratch(async root => {
    const proof = join(root, 'receipt')
    await saveEvidence(plan, demoReport, proof, [15])
    const commands = JSON.parse(await readFile(join(proof, '15', 'commands.json'), 'utf8'))
    assert.deepEqual(commands.map(c => c.verify.ok), [true, true, true])
    assert.equal(commands[1].verify.redactedCaller, true)
    assert.equal(demoReport.rows[15].checks[1].pass, false)
    await assert.rejects(saveEvidence(plan, demoReport, proof, [15]), { code: 'EEXIST' })
  }))

test('the gate signals a measured failure, persists an explicit report and refuses overwrites', () =>
  inScratch(async root => {
    const file = join(root, 'report.json')
    const options = { cwd: root, env: childEnv(root), windowsHide: true }
    const command = [bin, demo, '--gate', '--excerpts', '--json', file]
    await assert.rejects(run(process.execPath, command, options), { code: 2 })
    const { passages, ...report } = JSON.parse(await readFile(file, 'utf8'))
    assert.deepEqual(report, demoReport)
    assert.ok(Object.values(passages).every(p => p.startsWith('source: cards/')))
    await writeFile(file, 'existing')
    await assert.rejects(run(process.execPath, command, options), { code: 1 })
    assert.equal(await readFile(file, 'utf8'), 'existing')
  }))
