import { expect, test } from 'vitest'
import { firstGymDay, setsFor, suggestedWorkout, weekIndex } from './prescription'
import { plan, session, we } from './fixtures'

test('setsFor ramps from 2 to full sets', () => {
  expect(setsFor(we({ full_sets: 4 }), 1)).toBe(2)
  expect(setsFor(we({ full_sets: 4 }), 4)).toBe(2)
  expect(setsFor(we({ full_sets: 4 }), 5)).toBe(4)
  expect(setsFor(we({ full_sets: 2 }), 1)).toBe(2)
})
test('weekIndex is 1-based and 1 without a first day', () => {
  expect(weekIndex('2026-12-19', '2026-12-12')).toBe(2)
  expect(weekIndex('2026-12-18', '2026-12-12')).toBe(1)
  expect(weekIndex('2026-12-19', null)).toBe(1)
})
test('suggestedWorkout by weekday', () => {
  expect(suggestedWorkout(plan(), '2026-12-12')?.id).toBe('legs_b')
  expect(suggestedWorkout(plan(), '2026-12-16')).toBeNull()
  expect(suggestedWorkout(plan(), '2026-12-13')).toBeNull()
})
test('firstGymDay ignores home and deleted sessions', () => {
  const ss = [
    session({ id: 'a', kind: 'home', started_at: '2026-12-01T12:00:00Z' }),
    session({ id: 'b', deleted: true, started_at: '2026-12-02T12:00:00Z' }),
    session({ id: 'c', started_at: '2026-12-12T12:00:00Z' }),
  ]
  expect(firstGymDay(ss)).toBe('2026-12-12')
  expect(firstGymDay([])).toBeNull()
})
