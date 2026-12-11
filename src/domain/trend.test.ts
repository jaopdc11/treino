import { expect, test } from 'vitest'
import { e1rm, performanceDrop } from './trend'
import { session, set } from './fixtures'

function build(values: number[]) {
  const sessions = values.map((_, i) =>
    session({ id: `s${i}`, started_at: `2026-11-${String(10 + i).padStart(2, '0')}T12:00:00Z` }),
  )
  const sets = values.map((v, i) => set({ session_id: `s${i}`, weight_kg: v, reps: 1 }))
  return { sessions, sets }
}

test('e1rm uses Epley', () => {
  expect(e1rm(set({ weight_kg: 100, reps: 10 }))).toBeCloseTo(133.33, 2)
})
test('drop is detected', () => {
  const { sessions, sets } = build([100, 102, 104, 103, 95, 94])
  expect(performanceDrop(sets, sessions, 'ex1').dropping).toBe(true)
})
test('no drop on recovery', () => {
  const { sessions, sets } = build([100, 102, 104, 103, 101, 104])
  expect(performanceDrop(sets, sessions, 'ex1').dropping).toBe(false)
})
test('needs at least 6 sessions', () => {
  const { sessions, sets } = build([100, 102, 104, 103, 90])
  expect(performanceDrop(sets, sessions, 'ex1').dropping).toBe(false)
})
test('series is oldest first with best set per session', () => {
  const { sessions, sets } = build([100, 110])
  sets.push(set({ session_id: 's0', weight_kg: 120, reps: 1 }))
  const { series } = performanceDrop(sets, sessions, 'ex1')
  expect(series.map((x) => x.day)).toEqual(['2026-11-10', '2026-11-11'])
  expect(series[0].e1rm).toBeCloseTo(120 * (1 + 1 / 30))
})
