import { expect, test } from 'vitest'
import { ex, session, T, we } from './fixtures'
import {
  afterRemoval,
  append,
  defaultExtra,
  emptyLayout,
  layoutOf,
  prescribedSets,
  removeAt,
  replaceAt,
  slotsFor,
  withExtra,
  withExtraExercise,
  withoutExtra,
  withSkip,
  withSwap,
} from './layout'
import type { Workout } from './types'

const legs: Workout = {
  id: 'legs_a',
  name: 'Pernas A',
  weekday: 4,
  updated_at: T,
  exercises: [
    we({ position: 2, exercise_id: 'romanian_deadlift', full_sets: 3 }),
    we({ position: 1, exercise_id: 'bulgarian_split_squat', full_sets: 3, rep_min: 8, rep_max: 10 }),
    we({ position: 3, exercise_id: 'standing_calf', full_sets: 4, rep_min: 10, rep_max: 15 }),
  ],
}

test('layoutOf fills a missing layout', () => {
  expect(layoutOf(session())).toEqual(emptyLayout())
  expect(layoutOf(session({ layout: null }))).toEqual(emptyLayout())
})

test('slots follow plan order with swaps, skips, then extras', () => {
  let l = withSwap(emptyLayout(), 1, 'leg_press')
  l = withSkip(l, 2, true)
  l = withExtra(l, { exercise_id: 'pull_up', full_sets: 3, rep_min: 8, rep_max: 12 })
  const s = slotsFor(legs, l)
  expect(s.map((x) => [x.key, x.exerciseId, x.skipped])).toEqual([
    ['p1', 'leg_press', false],
    ['p2', 'romanian_deadlift', true],
    ['p3', 'standing_calf', false],
    ['x0', 'pull_up', false],
  ])
  // A swap keeps the slot's sets and reps.
  expect(s[0].we).toMatchObject({ full_sets: 3, rep_min: 8, rep_max: 10 })
  // Skipped slots prescribe nothing; extras use their own count, plan slots the week ramp-up.
  expect(s.map((x) => prescribedSets(x, 1))).toEqual([2, 0, 2, 3])
  expect(s.map((x) => prescribedSets(x, 5))).toEqual([3, 0, 4, 3])
})

test('swap, skip and extra edits are reversible', () => {
  const l = withSkip(withSwap(emptyLayout(), 1, 'leg_press'), 2, true)
  expect(withSkip(withSwap(l, 1, null), 2, false)).toEqual(emptyLayout())
  const x = withExtra(emptyLayout(), defaultExtra(ex({ id: 'a', kind: 'compound' })))
  expect(withExtraExercise(x, 0, 'b').extras[0].exercise_id).toBe('b')
  expect(withoutExtra(x, 0)).toEqual(emptyLayout())
})

test('default extra: 3 sets, 8–12 for compound and 12–15 for isolation', () => {
  expect(defaultExtra(ex({ id: 'pull_up', kind: 'compound' }))).toEqual({ exercise_id: 'pull_up', full_sets: 3, rep_min: 8, rep_max: 12 })
  expect(defaultExtra(ex({ id: 'c_x', kind: 'isolation' }))).toEqual({ exercise_id: 'c_x', full_sets: 3, rep_min: 12, rep_max: 15 })
})

test('replaceAt keeps sets, reps and note of the slot', () => {
  const list = replaceAt(legs.exercises, 1, 'leg_press')
  expect(list.map((x) => x.exercise_id)).toEqual(['leg_press', 'romanian_deadlift', 'standing_calf'])
  expect(list[0]).toMatchObject({ position: 1, full_sets: 3, rep_min: 8, rep_max: 10 })
})

test('removeAt drops the position and renumbers 1..n', () => {
  expect(removeAt(legs.exercises, 2).map((x) => [x.position, x.exercise_id])).toEqual([
    [1, 'bulgarian_split_squat'],
    [2, 'standing_calf'],
  ])
})

test('afterRemoval moves swaps and skips with their exercises', () => {
  let l = withSwap(emptyLayout(), 3, 'seated_calf')
  l = withSkip(l, 1, true)
  l = withSkip(l, 2, true)
  const after = afterRemoval(l, 2, legs.exercises)
  expect(after.swaps).toEqual({ '2': 'seated_calf' })
  expect(after.skipped).toEqual([1])
})

test('append adds at the end with the extra sets and reps', () => {
  const list = append(legs.exercises, { exercise_id: 'pull_up', full_sets: 3, rep_min: 8, rep_max: 12 })
  expect(list[3]).toEqual({ position: 4, exercise_id: 'pull_up', full_sets: 3, rep_min: 8, rep_max: 12, note: null })
})
