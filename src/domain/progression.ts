import type { Exercise, SetEntry, WorkoutExercise } from './types'

export function shouldIncrease(
  ex: Exercise,
  we: WorkoutExercise,
  prescribedSets: number,
  sets: SetEntry[],
): { increase: boolean; nextKg: number | null } {
  const live = sets.filter((s) => !s.deleted)
  const no = { increase: false, nextKg: null }
  if (ex.bodyweight || live.length === 0 || live.length < prescribedSets) return no
  const w = live[0].weight_kg
  if (!live.every((s) => s.weight_kg === w)) return no
  if (!live.every((s) => s.reps >= we.rep_max)) return no
  if (ex.kind === 'compound' && !live.every((s) => s.rir >= 2)) return no
  return { increase: true, nextKg: Math.round((w + ex.load_step_kg) * 100) / 100 }
}
