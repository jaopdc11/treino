import { daysBetween, isoWeekday, localDay } from './dates'
import { compensatedDay } from './streak'
import type { Plan, Session, Skip, Workout, WorkoutExercise } from './types'

export function firstGymDay(sessions: Session[]): string | null {
  let first: string | null = null
  for (const s of sessions) {
    if (s.deleted || s.kind !== 'gym') continue
    const d = localDay(s.started_at)
    if (first === null || d < first) first = d
  }
  return first
}

export function weekIndex(today: string, first: string | null): number {
  if (first === null) return 1
  return Math.max(1, Math.floor(daysBetween(first, today) / 7) + 1)
}

export function setsFor(we: WorkoutExercise, week: number): number {
  return week <= 4 ? Math.min(2, we.full_sets) : we.full_sets
}

/**
 * Workout of today's weekday; on a compensation day (a rest day making up for a skipped day of the
 * same week), the workout of the skipped day.
 */
export function suggestedWorkout(plan: Plan, today: string, skips: Skip[] = [], done: ReadonlySet<string> = new Set()): Workout | null {
  const made = compensatedDay(today, skips, done)
  const wd = isoWeekday(made ?? today)
  return plan.workouts.find((w) => w.weekday === wd) ?? null
}
