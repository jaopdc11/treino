import { expect, test } from 'vitest'
import { session, set, T } from './fixtures'
import { plan } from './fixtures'
import { suggestedWorkout } from './prescription'
import {
  compensatedDay,
  compensationFor,
  freeSkipsLeft,
  penalizedSkips,
  planWeek,
  qualifyingDays,
  streak,
} from './streak'
import { summary } from './summary'
import type { Skip } from './types'
import { level, totalXp } from './xp'

// Week of Mon 2026-12-14 .. Sun 2026-12-20. Training: Mon, Tue, Thu, Fri, Sat. Rest: Wed 16, Sun 20.
const skip = (day: string, p: Partial<Skip> = {}): Skip => ({ day, reason: 'Viagem a trabalho', updated_at: T, deleted: false, ...p })
function trained(...days: string[]) {
  return {
    sessions: days.map((d) => session({ id: d, started_at: `${d}T15:00:00Z`, finished_at: `${d}T16:00:00Z` })),
    sets: days.map((d) => set({ session_id: d })),
  }
}
const states = (r: ReturnType<typeof streak>) => r.week.map((d) => d.state)

test('a skipped training day keeps the streak without adding to it', () => {
  const { sessions, sets } = trained('2026-12-14')
  const r = streak(sessions, sets, '2026-12-15', [skip('2026-12-15')])
  expect(r.count).toBe(1)
  expect(r.week[1].state).toBe('skipped')
})

test('deleted skips are ignored', () => {
  const { sessions, sets } = trained('2026-12-14')
  const r = streak(sessions, sets, '2026-12-16', [skip('2026-12-15', { deleted: true })])
  expect(r.week[1].state).toBe('missed')
  expect(r.count).toBe(0)
})

test('skipping Tuesday turns Wednesday into a training day (pending today)', () => {
  const { sessions, sets } = trained('2026-12-14')
  const r = streak(sessions, sets, '2026-12-16', [skip('2026-12-15')])
  expect(states(r).slice(0, 3)).toEqual(['done', 'skipped', 'pending'])
  expect(r.count).toBe(1)
})

test('an untrained compensation day is missed and zeros the streak', () => {
  const { sessions, sets } = trained('2026-12-14')
  const r = streak(sessions, sets, '2026-12-17', [skip('2026-12-15')])
  expect(r.week[2].state).toBe('missed')
  expect(r.count).toBe(0)
})

test('a trained compensation day adds to the streak like any training day', () => {
  const { sessions, sets } = trained('2026-12-14', '2026-12-16')
  const r = streak(sessions, sets, '2026-12-17', [skip('2026-12-15')])
  expect(states(r).slice(0, 4)).toEqual(['done', 'skipped', 'done', 'pending'])
  expect(r.count).toBe(2)
})

test('a skipped compensation day passes the compensation to the next free rest day', () => {
  const skips = [skip('2026-12-15'), skip('2026-12-16')]
  const w = planWeek('2026-12-14', new Set(skips.map((s) => s.day)), new Set())
  expect(w.compensation.get('2026-12-16')).toBe('2026-12-15')
  expect(w.compensation.get('2026-12-20')).toBe('2026-12-16')
  const { sessions, sets } = trained('2026-12-14')
  const r = streak(sessions, sets, '2026-12-17', skips)
  expect(states(r).slice(0, 3)).toEqual(['done', 'skipped', 'skipped'])
  expect(r.count).toBe(1)
  // The workout to make up on Sunday is still Tuesday's.
  expect(compensatedDay('2026-12-20', skips, new Set())).toBe('2026-12-15')
})

test('the first rest day that is not already a compensation day is used', () => {
  const w = planWeek('2026-12-14', new Set(['2026-12-15', '2026-12-17']), new Set())
  expect(w.compensation.get('2026-12-16')).toBe('2026-12-15')
  expect(w.compensation.get('2026-12-20')).toBe('2026-12-17')
})

test('no compensation when no rest day remains in the week', () => {
  const w = planWeek('2026-12-14', new Set(['2026-12-15', '2026-12-17', '2026-12-18']), new Set())
  expect([...w.compensation.values()]).toEqual(['2026-12-15', '2026-12-17'])
  expect(compensationFor('2026-12-18', [skip('2026-12-15'), skip('2026-12-17')], new Set())).toBeNull()
  expect(compensationFor('2026-12-19', [], new Set())).toBe('2026-12-20')
  // Compensation stays inside the week: skipping Sunday's compensation does not reach next Wednesday.
  expect(planWeek('2026-12-14', new Set(['2026-12-19', '2026-12-20']), new Set()).compensation.size).toBe(1)
})

test('a skip on a day that was trained anyway does not count', () => {
  const { sessions, sets } = trained('2026-12-14', '2026-12-15')
  const skips = [skip('2026-12-15')]
  const r = streak(sessions, sets, '2026-12-16', skips)
  expect(states(r).slice(0, 3)).toEqual(['done', 'done', 'rest'])
  expect(r.count).toBe(2)
  expect(freeSkipsLeft('2026-12-16', skips, qualifyingDays(sessions, sets))).toBe(2)
})

test('a skip on a regular rest day is ignored', () => {
  const { sessions, sets } = trained('2026-12-14', '2026-12-15')
  const r = streak(sessions, sets, '2026-12-17', [skip('2026-12-16')])
  expect(r.week[2].state).toBe('rest')
  expect(freeSkipsLeft('2026-12-17', [skip('2026-12-16')], new Set())).toBe(2)
})

test('two skips a week are free; the third subtracts one day and costs 50 XP', () => {
  // Mon done, Tue skip (Wed comp, done), Thu skip (Sun comp), Fri skip: third of the week.
  const { sessions, sets } = trained('2026-12-14', '2026-12-16')
  const skips = [skip('2026-12-15'), skip('2026-12-17'), skip('2026-12-18')]
  const done = qualifyingDays(sessions, sets)
  const r = streak(sessions, sets, '2026-12-18', skips)
  expect(states(r).slice(0, 5)).toEqual(['done', 'skipped', 'done', 'skipped', 'skipped'])
  expect(r.count).toBe(1)
  expect(penalizedSkips(skips, done)).toBe(1)
  expect(penalizedSkips(skips.slice(0, 2), done)).toBe(0)
  expect(freeSkipsLeft('2026-12-18', skips.slice(0, 1), done)).toBe(1)
  expect(freeSkipsLeft('2026-12-18', skips.slice(0, 2), done)).toBe(0)
})

test('the penalty never takes the streak below zero', () => {
  const skips = ['2026-12-14', '2026-12-15', '2026-12-17'].map((d) => skip(d))
  expect(streak([], [], '2026-12-17', skips).count).toBe(0)
})

test('free skips reset every week', () => {
  const skips = [skip('2026-12-08'), skip('2026-12-10'), skip('2026-12-11')]
  expect(freeSkipsLeft('2026-12-14', skips, new Set())).toBe(2)
  expect(penalizedSkips(skips, new Set())).toBe(1)
})

test('the week strip shows skipped days and compensation days as training days', () => {
  const { sessions, sets } = trained('2026-12-14')
  const r = streak(sessions, sets, '2026-12-15', [skip('2026-12-15')])
  expect(states(r)).toEqual(['done', 'skipped', 'future', 'future', 'future', 'future', 'future'])
})

test('on a compensation day the suggested workout is the skipped day workout', () => {
  const skips = [skip('2026-12-15')]
  expect(suggestedWorkout(plan(), '2026-12-16', skips)?.id).toBe('pull')
  expect(suggestedWorkout(plan(), '2026-12-16')).toBeNull()
  // Trained on Tuesday after all: Wednesday is a rest day again.
  expect(suggestedWorkout(plan(), '2026-12-16', skips, new Set(['2026-12-15']))).toBeNull()
})

test('totalXp subtracts 50 per penalized skip and never goes below zero', () => {
  const base = { sets: [set()], sessions: [session()], records: 0, fullWeeks: 0 }
  expect(totalXp(base)).toBe(60)
  expect(totalXp({ ...base, penalizedSkips: 1 })).toBe(10)
  expect(totalXp({ ...base, penalizedSkips: 3 })).toBe(0)
})

test('summary applies the skip penalty to XP, so the level can drop', () => {
  // Five sets (50 XP) plus one finished session (50 XP): 100 XP, exactly level 2.
  const sessions = [session({ id: 'a', started_at: '2026-12-14T15:00:00Z', finished_at: '2026-12-14T16:00:00Z' })]
  const sets = Array.from({ length: 5 }, (_, i) => set({ id: `s${i}`, session_id: 'a', weight_kg: 10, reps: 5, created_at: '2026-12-14T15:00:00Z' }))
  const before = summary(sessions, sets, '2026-12-18', [])
  const after = summary(sessions, sets, '2026-12-18', [skip('2026-12-15'), skip('2026-12-17'), skip('2026-12-18')])
  expect(after.penalizedSkips).toBe(1)
  expect(after.xp).toBe(before.xp - 50)
  expect(level(before.xp)).toBe(2)
  expect(after.level).toBe(level(before.xp - 50))
  expect(after.level).toBeLessThan(before.level)
})
