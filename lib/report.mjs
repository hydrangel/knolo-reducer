import { readFile } from 'node:fs/promises'
import { describe } from './sets.mjs'

export function summary(report) {
  const join = masks => masks.map(mask => describe(report, mask)).join(' or ')
  const lines = [report.title + ' · ' + report.rows.length + ' builds, ' +
    report.rows.length * report.checks.length + ' searches']
  for (const check of report.checks) {
    const family = check.failures === null ? 'baseline already fails'
      : check.failures.length ? 'minimal failures ' + join(check.failures) : 'always passes'
    lines.push([check.id, check.release ? 'pass' : 'miss', family].join(' | '))
  }
  const plans = report.rollbacks
  lines.push(plans.length ? 'Minimal rollbacks · ' + join(plans) : 'No combination passes every check')
  return lines.join('\n')
}

export async function render(report) {
  const shell = await readFile(new URL('../viewer.html', import.meta.url), 'utf8')
  // The HTML parser closes script tags before JSON parsing happens.
  const safe = JSON.stringify(report).replaceAll('<', '\\u003c')
  return shell.replace('<!--REPORT-->', () => safe)
}
