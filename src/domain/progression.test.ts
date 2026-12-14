import { expect, test } from 'vitest'
import { shouldIncrease } from './progression'
import { ex, set, we } from './fixtures'

const iso = ex({ kind: 'isolation', load_step_kg: 2 })
const comp = ex({ kind: 'compound', load_step_kg: 2.5 })
const w = we({ rep_max: 12 })

test('isolation with all sets at rep_max and same weight raises', () => {
  const r = shouldIncrease(iso, w, 2, [set({ reps: 12, rir: 0 }), set({ reps: 12, rir: 0 })])
  expect(r).toEqual({ increase: true, nextKg: 22 })
})
test('compound with rir 1 does not raise', () => {
  const r = shouldIncrease(comp, w, 2, [set({ reps: 12, rir: 2 }), set({ reps: 12, rir: 1 })])
  expect(r.increase).toBe(false)
})
test('compound with rir >= 2 raises by load step', () => {
  const r = shouldIncrease(comp, w, 2, [set({ reps: 12 }), set({ reps: 12 })])
  expect(r).toEqual({ increase: true, nextKg: 22.5 })
})
test('different weights do not raise', () => {
  const r = shouldIncrease(iso, w, 2, [set({ reps: 12 }), set({ reps: 12, weight_kg: 22 })])
  expect(r.increase).toBe(false)
})
test('bodyweight exercise never suggests a load', () => {
  const bw = ex({ kind: 'compound', bodyweight: true })
  expect(shouldIncrease(bw, w, 2, [set({ weight_kg: 0, reps: 15 }), set({ weight_kg: 0, reps: 15 })]).increase).toBe(false)
})
test('fewer sets than prescribed does not raise', () => {
  expect(shouldIncrease(iso, w, 3, [set({ reps: 12 }), set({ reps: 12 })]).increase).toBe(false)
})
