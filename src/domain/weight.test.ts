import { expect, test } from 'vitest'
import { movingAverage7, rateStatus, weeklyRate } from './weight'
import type { Weight } from './types'

const w = (day: string, kg: number, deleted = false): Weight => ({ day, kg, updated_at: '', deleted })

test('movingAverage7 averages the entries that exist in the window', () => {
  const ws = [w('2026-12-10', 80), w('2026-12-08', 82), w('2026-12-01', 100), w('2026-12-09', 999, true)]
  expect(movingAverage7(ws, '2026-12-11')).toBe(81)
  expect(movingAverage7(ws, '2026-12-20')).toBeNull()
})
test('weeklyRate is the difference of averages', () => {
  const ws = [w('2026-12-04', 80), w('2026-12-11', 80.4)]
  expect(weeklyRate(ws, '2026-12-11')).toBeCloseTo(0.4)
})
test('weeklyRate is null without data 7 days back', () => {
  expect(weeklyRate([w('2026-12-11', 80)], '2026-12-11')).toBeNull()
})
test('rateStatus boundaries', () => {
  expect(rateStatus(0.24)).toBe('below')
  expect(rateStatus(0.25)).toBe('on_target')
  expect(rateStatus(0.5)).toBe('on_target')
  expect(rateStatus(0.51)).toBe('above')
})
