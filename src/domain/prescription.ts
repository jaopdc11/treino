import { daysBetween, isoWeekday, localDay } from './dates'
import type { Plan, Session, Workout, WorkoutExercise } from './types'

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

export function suggestedWorkout(plan: Plan, today: string): Workout | null {
  const wd = isoWeekday(today)
  return plan.workouts.find((w) => w.weekday === wd) ?? null
}
