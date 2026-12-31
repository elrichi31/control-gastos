require('./helpers/register-ts.cjs')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { comparablePreviousMonth } = require('../src/lib/month-comparison.ts')
const on = (...dates) => dates.map(fecha => ({ fecha }))
const dates = result => result.expenses.map(e => e.fecha)

test('compares only the days already elapsed, never the whole previous month', () => {
  const r = comparablePreviousMonth('2026-12-14', on('2026-10-31', '2026-11-01', '2026-11-14', '2026-11-14T23:59:59', '2026-11-15', '2026-12-01'))
  assert.equal(r.month, '2026-11'); assert.equal(r.untilDay, 14)
  assert.deepEqual(dates(r), ['2026-11-01', '2026-11-14', '2026-11-14T23:59:59'])
})
test('crosses the year and stops at the last day of a shorter month', () => {
  assert.equal(comparablePreviousMonth('2027-01-05', []).month, '2026-12')
  const r = comparablePreviousMonth('2026-03-31', on('2026-02-28', '2026-03-01'))
  assert.equal(r.untilDay, 28); assert.deepEqual(dates(r), ['2026-02-28'])
})
