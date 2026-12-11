import type { SetEntry } from './types'

export function isRecord(prior: SetEntry[], s: SetEntry): boolean {
  const p = prior.filter((x) => !x.deleted && x.id !== s.id)
  if (p.length === 0) return false
  const max = Math.max(...p.map((x) => x.weight_kg))
  if (s.weight_kg > max) return true
  if (s.weight_kg < max) return false
  const bestReps = Math.max(...p.filter((x) => x.weight_kg === max).map((x) => x.reps))
  return s.reps > bestReps
}

/** Non-deleted sets of the most recent session that contains the exercise, by position. */
export function lastPerformance(sets: SetEntry[], exerciseId: string): SetEntry[] {
  const mine = sets.filter((s) => !s.deleted && s.exercise_id === exerciseId)
  if (mine.length === 0) return []
  let latest = mine[0]
  for (const s of mine) if (s.created_at > latest.created_at) latest = s
  return mine
    .filter((s) => s.session_id === latest.session_id)
    .sort((a, b) => a.position - b.position)
}
