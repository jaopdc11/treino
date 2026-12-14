import { expect, test } from 'vitest'
import { weeklyVolume } from './volume'
import { ex, session, set } from './fixtures'
import type { Plan } from './types'

const p: Plan = {
  workouts: [],
  exercises: [
    ex({
      id: 'incline_db_press',
      muscles: [
        { muscle: 'chest', weight: 1 },
        { muscle: 'front_delts', weight: 0.5 },
        { muscle: 'triceps', weight: 0.5 },
      ],
    }),
    ex({ id: 'push_up', muscles: [{ muscle: 'chest', weight: 1 }] }),
  ],
}
const mon = '2026-12-14'
const inWeek = session({ id: 'in', started_at: '2026-12-15T12:00:00Z' })

test('maps one set to muscles', () => {
  const v = weeklyVolume(p, [inWeek], [set({ session_id: 'in', exercise_id: 'incline_db_press' })], mon)
  expect(v).toEqual({ chest: 1, front_delts: 0.5, triceps: 0.5 })
})
test('ignores sets outside the week', () => {
  const out = session({ id: 'out', started_at: '2026-12-08T12:00:00Z' })
  expect(weeklyVolume(p, [out], [set({ session_id: 'out', exercise_id: 'push_up' })], mon)).toEqual({})
})
test('ignores deleted sets and sessions', () => {
  const del = session({ id: 'del', started_at: '2026-12-15T12:00:00Z', deleted: true })
  const sets = [
    set({ session_id: 'in', exercise_id: 'push_up', deleted: true }),
    set({ session_id: 'del', exercise_id: 'push_up' }),
  ]
  expect(weeklyVolume(p, [inWeek, del], sets, mon)).toEqual({})
})
test('counts custom exercises (e.g. done as an extra) through their muscles', () => {
  const withCustom: Plan = {
    ...p,
    exercises: [...p.exercises, ex({ id: 'c_obliquos01', custom: true, muscles: [{ muscle: 'obliques', weight: 1 }, { muscle: 'abs', weight: 0.5 }] })],
  }
  const sets = [1, 2, 3].map((position) => set({ session_id: 'in', exercise_id: 'c_obliquos01', position }))
  expect(weeklyVolume(withCustom, [inWeek], sets, mon)).toEqual({ obliques: 3, abs: 1.5 })
})
test('counts home sessions', () => {
  const home = session({ id: 'h', kind: 'home', started_at: '2026-12-16T12:00:00Z' })
  expect(weeklyVolume(p, [home], [set({ session_id: 'h', exercise_id: 'push_up' })], mon)).toEqual({ chest: 1 })
})
