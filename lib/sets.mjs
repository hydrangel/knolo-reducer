// Removing one bit at a time is insufficient. An edit can fix a smaller
// failure and another edit can bring it back. Visit every proper submask.
export function minimalMasks(size, predicate) {
  const matches = Array.from({ length: 2 ** size }, (_, mask) => Boolean(predicate(mask)))
  const out = []
  for (let m = 0; m < matches.length; m++) {
    if (!matches[m]) continue
    if (m === 0) return [0]
    let sub = (m - 1) & m
    while (sub && !matches[sub]) sub = (sub - 1) & m
    if (!matches[sub]) out.push(m)
  }
  return out.sort((a, b) => bitCount(a) - bitCount(b) || a - b)
}

function bitCount(mask) {
  let count = 0
  while (mask) {
    mask &= mask - 1
    count++
  }
  return count
}

export function summarize(plan, rows) {
  const width = plan.edits.length
  const full = 2 ** width - 1
  const passes = (mask, i) => rows[mask].checks[i].pass
  if (rows.length !== full + 1 || rows.some((r, m) => r.mask !== m ||
    r.checks.length !== plan.checks.length ||
    r.checks.some((check, i) => check.id !== plan.checks[i].id || typeof check.pass !== 'boolean'))) {
    throw new Error('Incomplete edit lattice')
  }
  const checks = plan.checks.map((check, i) => ({
    ...check,
    baseline: passes(0, i),
    release: passes(full, i),
    failures: passes(0, i) ? minimalMasks(width, mask => !passes(mask, i)) : null,
  }))
  const clean = mask => rows[mask].checks.every(check => check.pass)
  return {
    version: 1,
    title: plan.title,
    edits: plan.edits.map(({ id, label, targets }) => ({
      id, label, paths: [...targets.keys()].sort(),
    })),
    checks,
    full,
    rollbacks: minimalMasks(width, removed => clean(full ^ removed)),
    rows,
  }
}

export function describe(report, mask) {
  return report.edits.filter((_, i) => mask & (1 << i)).map(e => e.id).join('+') || 'none'
}
