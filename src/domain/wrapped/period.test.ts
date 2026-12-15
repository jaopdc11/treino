import { expect, test } from 'vitest'
import { availablePeriods, periodLabel, periodRange } from './period'
import { state, workout } from './test-util'

test('current month is partial and clipped to today', () => {
  expect(periodRange({ kind: 'month', year: 2026, month: 12 }, '2026-12-15')).toEqual({ from: '2026-12-01', to: '2026-12-15', partial: true })
})

test('a closed month ends on its last day', () => {
  expect(periodRange({ kind: 'month', year: 2026, month: 11 }, '2026-12-15')).toEqual({ from: '2026-11-01', to: '2026-11-30', partial: false })
  expect(periodRange({ kind: 'month', year: 2028, month: 2 }, '2029-01-01').to).toBe('2028-02-29')
})

test('the last day of the month is still partial', () => {
  expect(periodRange({ kind: 'month', year: 2026, month: 12 }, '2026-12-31').partial).toBe(true)
})

test('labels', () => {
  expect(periodLabel({ kind: 'month', year: 2026, month: 12 })).toBe('Dezembro de 2026')
  expect(periodLabel({ kind: 'year', year: 2026 })).toBe('2026')
})

test('available periods: year first, then its months, most recent first; deleted sessions do not count', () => {
  const nov = workout('2026-11-20', [{}], { deleted: true })
  const dec = workout('2026-12-14')
  const jan = workout('2027-01-04')
  const out = availablePeriods(state([nov, dec, jan]), '2027-01-10')
  expect(out.map((x) => x.period)).toEqual([
    { kind: 'year', year: 2027 },
    { kind: 'month', year: 2027, month: 1 },
    { kind: 'year', year: 2026 },
    { kind: 'month', year: 2026, month: 12 },
  ])
  expect(out[0].partial).toBe(true)
  expect(out[3].partial).toBe(false)
})
