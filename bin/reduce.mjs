import { writeFile } from 'node:fs/promises'
import { loadCase } from '../lib/case.mjs'
import { sweep } from '../lib/experiment.mjs'
import { render, summary } from '../lib/report.mjs'

const [path, ...options] = process.argv.slice(2)
if (!path || path === '--help') {
  console.log('Usage    node bin/reduce.mjs case.json [--html new.html] [--json new.json] [--excerpts] [--gate]')
  console.log('Reports always contain queries, snippets and names. Add --excerpts to include retrieved text.')
  console.log('The gate exits 2 for a release miss. Invalid input or an incomplete replay exits 1.')
  process.exit(path ? 0 : 1)
}
const args = new Map()
while (options.length) {
  const key = options.shift()
  if (!['--html', '--json', '--gate', '--excerpts'].includes(key) || args.has(key)) throw new Error('Unexpected option ' + key)
  const value = key === '--gate' || key === '--excerpts' ? true : options.shift()
  if (!value || String(value).startsWith('--')) throw new Error('Missing value for ' + key)
  args.set(key, value)
}
const report = await sweep(await loadCase(path), { excerpts: args.has('--excerpts') })
console.log(summary(report))
for (const [key, target] of args) {
  if (target === true) continue
  const text = key === '--html' ? await render(report) : JSON.stringify(report, null, 2) + '\n'
  await writeFile(target, text, { flag: 'wx', mode: 0o600 })
}
if (args.has('--gate') && report.checks.some(check => !check.release)) process.exitCode = 2
