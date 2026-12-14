import { localDay } from './dates'
import type { Exercise, Session, SetEntry, Skip, Workout } from './types'

export interface HistorySession {
  kind: 'session'
  day: string
  session: Session
  workoutName: string
  sets: number
  volume: number
  /** Null while the session was never finished. */
  minutes: number | null
}

export interface HistorySkip {
  kind: 'skip'
  day: string
  reason: string
}

export type HistoryEntry = HistorySession | HistorySkip

export function workoutName(session: Session, workouts: Workout[]): string {
  const w = workouts.find((x) => x.id === session.workout_id)
  if (w) return w.name
  return session.kind === 'home' ? 'Treino em casa' : 'Treino avulso'
}

/**
 * Every past session worth showing (finished, or with at least one set) and every skipped day,
 * newest first. On the same day, sessions come before the skip, latest session first.
 */
export function historyEntries(sessions: Session[], sets: SetEntry[], skips: Skip[], workouts: Workout[]): HistoryEntry[] {
  const live = new Map<string, SetEntry[]>()
  for (const s of sets) {
    if (s.deleted) continue
    const list = live.get(s.session_id)
    if (list) list.push(s)
    else live.set(s.session_id, [s])
  }

  const out: (HistoryEntry & { at: number })[] = []
  for (const s of sessions) {
    if (s.deleted) continue
    const mine = live.get(s.id) ?? []
    if (!s.finished_at && mine.length === 0) continue
    const start = Date.parse(s.started_at)
    out.push({
      kind: 'session',
      day: localDay(s.started_at),
      session: s,
      workoutName: workoutName(s, workouts),
      sets: mine.length,
      volume: mine.reduce((a, x) => a + x.weight_kg * x.reps, 0),
      minutes: s.finished_at ? Math.max(1, Math.round((Date.parse(s.finished_at) - start) / 60000)) : null,
      at: start,
    })
  }
  for (const k of skips) {
    if (k.deleted) continue
    out.push({ kind: 'skip', day: k.day, reason: k.reason, at: -Infinity })
  }

  out.sort((a, b) => (a.day === b.day ? b.at - a.at : a.day < b.day ? 1 : -1))
  return out.map(({ at: _at, ...e }) => e as HistoryEntry)
}

export interface ExerciseLog {
  exerciseId: string
  name: string
  bodyweight: boolean
  unilateral: boolean
  sets: SetEntry[]
}

/** The session's live sets grouped by exercise, in the order the exercises were started. */
export function sessionLog(sessionId: string, sets: SetEntry[], exercises: Exercise[]): ExerciseLog[] {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const mine = sets
    .filter((s) => s.session_id === sessionId && !s.deleted)
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
  const groups = new Map<string, SetEntry[]>()
  for (const s of mine) {
    const g = groups.get(s.exercise_id)
    if (g) g.push(s)
    else groups.set(s.exercise_id, [s])
  }
  return [...groups].map(([id, list]) => {
    const e = byId.get(id)
    return {
      exerciseId: id,
      name: e?.name ?? id,
      bodyweight: e?.bodyweight ?? false,
      unilateral: e?.unilateral ?? false,
      sets: list.sort((a, b) => a.position - b.position || Date.parse(a.created_at) - Date.parse(b.created_at)),
    }
  })
}
