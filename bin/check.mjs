import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import { loadCase } from '../lib/case.mjs'
import { build, evaluate, inScratch, sweep } from '../lib/experiment.mjs'
import { replayExport } from '../lib/mount.mjs'
import { render } from '../lib/report.mjs'
import { verifyOne } from '../lib/proof.mjs'
import { checkExamples } from './examples.mjs'

const project = fileURLToPath(new URL('../', import.meta.url))
const proof = process.argv[2] ? resolve(process.argv[2]) : join(project, 'proof')
const read = async path => JSON.parse(await readFile(path, 'utf8'))
const plan = await loadCase(join(project, 'demo/case.json'))
const examples = checkExamples()
const report = await sweep(plan, { excerpts: true })
const saved = await readFile(join(project, 'replay.html'), 'utf8')
assert.ok(await render(report) === saved, 'HTML snapshot differs from current searches')
assert.deepEqual(report.checks.map(c => c.failures), [[3], [6], []])
assert.deepEqual(report.rollbacks, [2, 5])
const pins = await read(join(proof, 'pins.json'))
assert.deepEqual(pins.map(pin => pin.mask), [0, 3, 6, 13, 15])
let checked = 0
for (const { mask, sha256, stateRoot } of pins) {
  const row = report.rows[mask]
  assert.equal(sha256, row.sha256)
  assert.equal(stateRoot, row.stateRoot)
  const dir = join(proof, String(mask))
  const image = join(dir, 'files.v5')
  const commands = await read(join(dir, 'commands.json'))
  assert.equal(commands.length, plan.checks.length)
  await inScratch(async root => {
    const ctx = await replayExport(root, dir, { sha256, stateRoot }, plan.checks)
    assert.deepEqual(ctx.outputs.map((actual, i) => evaluate(plan.checks[i], actual, ctx)), row.checks)
  })
  await inScratch(async root => {
    const rebuilt = await build(plan, mask, root)
    assert.ok((await readFile(image)).equals(await readFile(rebuilt.imagePath)), 'Image differs from source')
    for (const [i, check] of plan.checks.entries()) {
      const bundle = join(dir, check.id + '.receipt.json')
      const output = await verifyOne(root, bundle, image, row, check, row.checks[i])
      assert.deepEqual(output, commands[i])
      checked++
    }
  })
  console.log('Rebuilt mask ' + mask + ', verified all ' + commands.length + ' bundles and citations.')
}
console.log(Object.keys(examples).length + ' SQLite recipes, ' + report.rows.length +
  ' states, ' + checked + ' portable MCP receipts checked.')
