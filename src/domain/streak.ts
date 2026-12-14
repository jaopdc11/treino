import { addDays, isoWeekday, localDay, mondayOf } from './dates'
import type { Session, SetEntry, Skip } from './types'

export type DayState = 'done' | 'rest' | 'missed' | 'pending' | 'skipped' | 'future'

/** Regular training weekdays (ISO): Mon, Tue, Thu, Fri, Sat. */
export const TRAINING = new Set([1, 2, 4, 5, 6])

/** Skips per week that cost nothing; each one after that costs a streak day and SKIP_PENALTY_XP. */
export const FREE_SKIPS = 2
export const SKIP_PENALTY_XP = 50

/** Days with a finished gym session that has at least one live set. */
export function qualifyingDays(sessions: Session[], sets: SetEntry[]): Set<string> {
  const withSets = new Set(sets.filter((s) => !s.deleted).map((s) => s.session_id))
  const days = new Set<string>()
  for (const s of sessions) {
    if (s.deleted || s.kind !== 'gym' || !s.finished_at || !withSets.has(s.id)) continue
    days.add(localDay(s.started_at))
  }
  return days
}

export function activeSkipDays(skips: Skip[]): Set<string> {
  return new Set(skips.filter((s) => !s.deleted).map((s) => s.day))
}

export interface WeekPlan {
  /** Rest days turned into training days: compensation day to the skipped day it makes up for. */
  compensation: Map<string, string>
  /** Training days skipped with a justification (and not trained anyway). */
  skipped: Set<string>
  /** Skips beyond the free ones of the week. */
  penalized: Set<string>
}

/**
 * Resolves a Mon–Sun week: a skipped training day turns the first following rest day of the same week
 * (that is not already a compensation day) into a training day. Compensation days can be skipped too.
 */
export function planWeek(monday: string, skipDays: ReadonlySet<string>, done: ReadonlySet<string>): WeekPlan {
  const compensation = new Map<string, string>()
  const skipped = new Set<string>()
  const penalized = new Set<string>()
  for (let i = 0; i < 7; i++) {
    const day = addDays(monday, i)
    const training = TRAINING.has(isoWeekday(day)) || compensation.has(day)
    if (!training || done.has(day) || !skipDays.has(day)) continue
    skipped.add(day)
    if (skipped.size > FREE_SKIPS) penalized.add(day)
    for (let j = i + 1; j < 7; j++) {
      const d = addDays(monday, j)
      if (!TRAINING.has(isoWeekday(d)) && !compensation.has(d)) {
        compensation.set(d, day)
        break
      }
    }
  }
  return { compensation, skipped, penalized }
}

/** Week plans computed once per Monday. */
function weekCache(skipDays: ReadonlySet<string>, done: ReadonlySet<string>) {
  const cache = new Map<string, WeekPlan>()
  return (day: string): WeekPlan => {
    const m = mondayOf(day)
    let w = cache.get(m)
    if (!w) {
      w = planWeek(m, skipDays, done)
      cache.set(m, w)
    }
    return w
  }
}

export function isTrainingDay(day: string, week: WeekPlan): boolean {
  return TRAINING.has(isoWeekday(day)) || week.compensation.has(day)
}

/**
 * The regular training day that `day` makes up for, or null when it is not a compensation day.
 * A skipped compensation day passes the original day on to the next compensation day.
 */
export function compensatedDay(day: string, skips: Skip[], done: ReadonlySet<string>): string | null {
  const { compensation } = planWeek(mondayOf(day), activeSkipDays(skips), done)
  let made = compensation.get(day) ?? null
  while (made !== null && compensation.has(made)) made = compensation.get(made)!
  return made
}

/** The rest day that would make up for `day` if it were skipped now, or null when none is left in the week. */
export function compensationFor(day: string, skips: Skip[], done: ReadonlySet<string>): string | null {
  const days = activeSkipDays(skips)
  days.add(day)
  for (const [comp, skipped] of planWeek(mondayOf(day), days, done).compensation) if (skipped === day) return comp
  return null
}

/** Skips beyond the free ones, over all weeks (each one costs SKIP_PENALTY_XP). */
export function penalizedSkips(skips: Skip[], done: ReadonlySet<string>): number {
  const days = activeSkipDays(skips)
  const week = weekCache(days, done)
  const mondays = new Set([...days].map(mondayOf))
  let n = 0
  for (const m of mondays) n += week(m).penalized.size
  return n
}

/** Free skips left in the week of `today`. */
export function freeSkipsLeft(today: string, skips: Skip[], done: ReadonlySet<string>): number {
  const w = planWeek(mondayOf(today), activeSkipDays(skips), done)
  return Math.max(0, FREE_SKIPS - w.skipped.size)
}

export function streak(
  sessions: Session[],
  sets: SetEntry[],
  today: string,
  skips: Skip[] = [],
): { count: number; week: { day: string; state: DayState }[] } {
  const qualifying = qualifyingDays(sessions, sets)
  const week = weekCache(activeSkipDays(skips), qualifying)
  const first = [...qualifying].sort()[0] ?? today

  const states = new Map<string, DayState>()
  // Only finished workouts add to the count; rest days and skipped days keep it alive but never add.
  let count = 0
  for (let d = first; d <= today; d = addDays(d, 1)) {
    const w = week(d)
    if (isTrainingDay(d, w)) {
      if (qualifying.has(d)) {
        count++
        states.set(d, 'done')
      } else if (w.skipped.has(d)) {
        if (w.penalized.has(d)) count = Math.max(0, count - 1)
        states.set(d, 'skipped')
      } else if (d === today) {
        states.set(d, 'pending')
      } else {
        count = 0
        states.set(d, 'missed')
      }
    } else {
      states.set(d, 'rest')
    }
  }

  const monday = mondayOf(today)
  const current = week(today)
  const strip = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i)
    let state: DayState
    if (day > today) state = 'future'
    else state = states.get(day) ?? (current.skipped.has(day) ? 'skipped' : isTrainingDay(day, current) ? 'future' : 'rest')
    return { day, state }
  })
  return { count, week: strip }
}
