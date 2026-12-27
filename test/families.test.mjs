import test from 'node:test'
import assert from 'node:assert/strict'
import { minimalMasks, summarize } from '../lib/sets.mjs'

test('matches the defining subset property for every Boolean outcome on four edits', () => {
  for (let truth = 0; truth < 65536; truth++) {
    const holds = mask => (truth & (1 << mask)) !== 0
    const yes = Array.from({ length: 16 }, (_, m) => m).filter(holds)
    const oracle = yes.filter(m => !yes.some(t => t !== m && (t & m) === t))
    const actual = minimalMasks(4, holds)
    assert.deepEqual(actual.toSorted((a, b) => a - b), oracle)
  }
})

test('a failure can disappear, then return after two more edits', () => {
  const failures = new Set([1, 7])
  // Removing any one bit from 7 gives a pass. Subset 1 still fails.
  assert.deepEqual(minimalMasks(3, m => failures.has(m)), [1])
})

test('orders smallest cardinalities before mask number', () => {
  const failures = new Set([3, 8, 11])
  assert.deepEqual(minimalMasks(4, m => failures.has(m)), [8, 3])
})

const plan = {
  title: 'Small', checks: [{ id: 'q' }],
  edits: [{ id: 'A', label: 'Add', targets: new Map() }],
}
const rows = (...values) => values.map((pass, mask) => ({ mask, checks: [{ id: 'q', pass }] }))

test('a pre-existing failure is not attributed to the patch', () => {
  const report = summarize(plan, rows(false, false))
  assert.equal(report.checks[0].failures, null)
  assert.deepEqual(report.rollbacks, [])
})

test('a passing release needs no rollback', () => {
  assert.deepEqual(summarize(plan, rows(false, true)).rollbacks, [0])
})

test('missing or swapped builds abort analysis', () => {
  assert.throws(() => summarize(plan, rows(true)), /incomplete/i)
  assert.throws(() => summarize(plan, rows(true, false).reverse()), /incomplete/i)
  assert.throws(() => summarize(plan, rows(true, 'no')), /incomplete/i)
})
