import { expect, test } from 'vitest'
import { weightChange } from './body'
import { buildWrapped, profile } from './build'
import { periodRange } from './period'
import { state, weight, workout } from './test-util'

test('a month with no sessions has only the opening card', () => {
  const s = state([workout('2026-12-14')])
  expect(buildWrapped(s, { kind: 'month', year: 2027, month: 2 }, '2027-03-10').map((c) => c.type)).toEqual(['opening'])
})

test('December 2026: opening first, summary last, calendar and no year-over-year', () => {
  const s = state(['2026-12-14', '2026-12-15', '2026-12-17'].map((d) => workout(d, [{ weight_kg: 50 }, { weight_kg: 55 }])))
  const cards = buildWrapped(s, { kind: 'month', year: 2026, month: 12 }, '2026-12-17')
  const types = cards.map((c) => c.type)
  expect(types[0]).toBe('opening')
  expect(types[types.length - 1]).toBe('summary')
  expect(types).toContain('calendar')
  expect(types).toContain('skips')
  expect(types).not.toContain('yoy')
  const cal = cards.find((c) => c.type === 'calendar')
  expect(cal?.type === 'calendar' && cal.days).toHaveLength(31)
})

test('2027 yearly with only December 2026 behind it has no year-over-year', () => {
  const s = state([workout('2026-12-14'), workout('2027-01-04'), workout('2027-01-05')])
  const types = buildWrapped(s, { kind: 'year', year: 2027 }, '2027-12-31').map((c) => c.type)
  expect(types).toContain('months')
  expect(types).not.toContain('yoy')
})

test('year-over-year appears when the previous year has 6 months of sessions', () => {
  const prev = ['01', '02', '03', '04', '05', '06'].map((m) => workout(`2027-${m}-04`))
  const s = state([...prev, workout('2028-01-04')])
  expect(buildWrapped(s, { kind: 'year', year: 2028 }, '2028-06-01').map((c) => c.type)).toContain('yoy')
})

test('"Primeiro recorde" milestones are first ever, not first of the year', () => {
  const s = state([
    workout('2026-12-14', [{ weight_kg: 50 }]),
    workout('2026-12-15', [{ weight_kg: 55 }]), // first record ever, in 2026
    workout('2027-01-04', [{ weight_kg: 60 }]), // a later record, in 2027
  ])
  const ms = buildWrapped(s, { kind: 'year', year: 2027 }, '2027-12-31').find((c) => c.type === 'milestones')
  expect(ms).toBeUndefined()
  const ms26 = buildWrapped(s, { kind: 'year', year: 2026 }, '2027-12-31').find((c) => c.type === 'milestones')
  expect(ms26?.type === 'milestones' && ms26.items.map((i) => i.label)).toEqual(['Primeiro treino registrado', 'Primeiro recorde: Supino'])
})

test('profile priority: Constante beats progress', () => {
  expect(profile({ adherence: { done: 5, planned: 5 }, records: 9, jump: null, weeklySets: 80, workouts: 5 }).label).toBe('Constante')
  expect(profile({ adherence: { done: 2, planned: 5 }, records: 5, jump: null, weeklySets: 0, workouts: 2 }).label).toBe('Em progressão')
  expect(profile({ adherence: { done: 2, planned: 5 }, records: 0, jump: null, weeklySets: 70, workouts: 2 }).label).toBe('Volume alto')
  expect(profile({ adherence: null, records: 0, jump: null, weeklySets: 0, workouts: 1 })).toEqual({ label: 'Em andamento', criterion: '1 treino no período' })
})

test('weight change uses the 7-day average at the first and last weigh-in', () => {
  const s = state([], { weights: [weight('2026-12-01', 80), weight('2026-12-02', 82), weight('2026-12-20', 83)] })
  const w = weightChange(s, periodRange({ kind: 'month', year: 2026, month: 12 }, '2026-12-31'))!
  expect(w.start).toBe(80)
  expect(w.end).toBe(83)
  expect(w.diff).toBe(3)
})
