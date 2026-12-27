import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadCase } from '../lib/case.mjs'
import { sweep } from '../lib/experiment.mjs'
import { saveEvidence } from '../lib/proof.mjs'
import { checkExamples } from './examples.mjs'

const destination = process.argv[2]
if (!destination || process.argv.length !== 3) throw new Error('Supply one new output directory')
const path = fileURLToPath(new URL('../demo/case.json', import.meta.url))
checkExamples()
const plan = await loadCase(path)
const report = await sweep(plan)
// The baseline, two minimal counterexamples, the repaired release and the
// release as submitted. Recompute all 16 states on every check.
const samples = [0, 3, 6, 13, 15]
await saveEvidence(plan, report, resolve(destination), samples)
console.log('Recorded ' + (samples.length * plan.checks.length) + ' searches with MCP and CLI.')
