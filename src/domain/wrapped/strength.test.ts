import { expect, test } from 'vitest'
import { ex } from '../fixtures'
import { periodRange } from './period'
import { effort, recordsIn, tonnage, totals, work } from './strength'
import { state, weight, workout } from './test-util'

const DEC = periodRange({ kind: 'month', year: 2026, month: 12 }, '2026-12-31')

test('unilateral sets count both sides in tonnage', () => {
  const s = state([workout('2026-12-14', [{ exercise_id: 'u', weight_kg: 20, reps: 10 }])], {
    exercises: [ex({ id: 'u', name: 'Búlgaro', unilateral: true })],
  })
  expect(tonnage(s, DEC)).toEqual({ kg: 400, bodyTimes: null })
})

test('tonnage compares with body weight', () => {
  const s = state([workout('2026-12-14', [{ weight_kg: 100, reps: 8 }])], { weights: [weight('2026-12-14', 80)] })
  expect(tonnage(s, DEC)).toEqual({ kg: 800, bodyTimes: 10 })
})

test('bodyweight-only period: no tonnage, work or jump, but totals', () => {
  const s = state([workout('2026-12-14', [{ weight_kg: 0, reps: 12 }]), workout('2026-12-15', [{ weight_kg: 0, reps: 15 }])])
  expect(tonnage(s, DEC)).toBeNull()
  expect(work(s, DEC)).toBeNull()
  expect(recordsIn(s, DEC).jump).toBeNull()
  expect(totals(s, DEC)).toEqual({ sets: 2, reps: 27, top: { name: 'Supino', sets: 2 } })
})

test('jump without earlier data compares the first and last session of the period', () => {
  const s = state([workout('2026-12-14', [{ weight_kg: 100, reps: 10 }]), workout('2026-12-21', [{ weight_kg: 110, reps: 10 }])])
  const j = recordsIn(s, DEC).jump!
  expect(j.pct).toBeCloseTo(0.1, 10)
  expect(j.againstBefore).toBe(false)
  expect(j.first).toEqual({ kg: 100, reps: 10, day: '2026-12-14' })
  expect(j.last).toEqual({ kg: 110, reps: 10, day: '2026-12-21' })
})

test('with history, the headline compares against before but the card shows first vs last session of the period', () => {
  const s = state([
    workout('2026-11-23', [{ weight_kg: 90, reps: 10 }]),
    workout('2026-12-14', [{ weight_kg: 95, reps: 10 }]),
    workout('2026-12-21', [{ weight_kg: 99, reps: 10 }]),
  ])
  const j = recordsIn(s, DEC).jump!
  expect(j.againstBefore).toBe(true)
  expect(j.pct).toBeCloseTo(99 / 90 - 1, 10)
  expect(j.display).toBe('sessions')
  expect(j.first).toEqual({ kg: 95, reps: 10, day: '2026-12-14' })
  expect(j.last).toEqual({ kg: 99, reps: 10, day: '2026-12-21' })
  expect(j.displayPct).toBeCloseTo(99 / 95 - 1, 10)
})

test('with a single session in the period, the card falls back to best before vs best inside', () => {
  const s = state([workout('2026-11-23', [{ weight_kg: 90, reps: 10 }]), workout('2026-12-14', [{ weight_kg: 99, reps: 10 }])])
  const j = recordsIn(s, DEC).jump!
  expect(j.display).toBe('best')
  expect(j.first.day).toBe('2026-11-23')
})

test('body weight for a period before the first weigh-in uses the latest one available', () => {
  const s = state([workout('2026-12-14', [{ weight_kg: 100, reps: 8 }])], { weights: [weight('2027-02-01', 80)] })
  expect(tonnage(s, DEC)?.bodyTimes).toBe(10)
})

test('records set before the range do not count in it', () => {
  const s = state([
    workout('2026-11-23', [{ weight_kg: 50 }]),
    workout('2026-11-24', [{ weight_kg: 60 }]), // record in November
    workout('2026-12-14', [{ weight_kg: 60, reps: 12 }]), // record in December (same load, more reps)
    workout('2026-12-15', [{ weight_kg: 55 }]),
  ])
  const r = recordsIn(s, DEC)
  expect(r.count).toBe(1)
  expect(r.jump?.againstBefore).toBe(true)
})

test('work uses the travel table and reports coverage', () => {
  const s = state(
    [workout('2026-12-14', [{ exercise_id: 'barbell_bench_press', weight_kg: 100, reps: 10 }, { exercise_id: 'custom', weight_kg: 10, reps: 10 }])],
    { exercises: [ex({ id: 'barbell_bench_press' }), ex({ id: 'custom', custom: true })] },
  )
  const w = work(s, DEC)!
  expect(w.kj).toBeCloseTo((100 * 9.81 * 0.4 * 10) / 1000, 6)
  expect(w.coverage).toBe(0.5)
})

test('effort: average RIR and the hardest RIR 0 set', () => {
  const s = state([
    workout('2026-12-14', [
      { weight_kg: 100, reps: 5, rir: 0 },
      { weight_kg: 60, reps: 10, rir: 0 },
      { weight_kg: 80, reps: 8, rir: 2 },
    ]),
  ])
  expect(effort(s, DEC)).toEqual({ avgRir: 2 / 3, hardest: { name: 'Supino', kg: 100, reps: 5 } })
})
