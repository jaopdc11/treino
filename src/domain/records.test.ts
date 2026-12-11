import { expect, test } from 'vitest'
import { isRecord, lastPerformance } from './records'
import { set } from './fixtures'

test('first set is not a record', () => {
  expect(isRecord([], set())).toBe(false)
})
test('heavier is a record', () => {
  expect(isRecord([set({ weight_kg: 20 })], set({ weight_kg: 22 }))).toBe(true)
})
test('same weight with more reps is a record', () => {
  expect(isRecord([set({ reps: 10 })], set({ reps: 11 }))).toBe(true)
})
test('same weight, same reps is not', () => {
  expect(isRecord([set({ reps: 10 })], set({ reps: 10 }))).toBe(false)
})
test('lighter is not', () => {
  expect(isRecord([set({ weight_kg: 20 })], set({ weight_kg: 10, reps: 30 }))).toBe(false)
})
test('lastPerformance returns the latest session sets by position', () => {
  const sets = [
    set({ session_id: 'a', created_at: '2026-12-01T10:00:00Z', position: 1 }),
    set({ session_id: 'b', created_at: '2026-12-08T10:01:00Z', position: 2 }),
    set({ session_id: 'b', created_at: '2026-12-08T10:00:00Z', position: 1 }),
    set({ session_id: 'b', exercise_id: 'other' }),
    set({ session_id: 'b', created_at: '2026-12-08T10:02:00Z', position: 3, deleted: true }),
  ]
  const r = lastPerformance(sets, 'ex1')
  expect(r.map((s) => s.position)).toEqual([1, 2])
  expect(lastPerformance(sets, 'nope')).toEqual([])
})
