import { addDays, isoWeekday, localDay, mondayOf } from './dates'
import type { Session, SetEntry } from './types'

export type DayState = 'done' | 'rest' | 'missed' | 'pending' | 'future'

const TRAINING = new Set([1, 2, 4, 5, 6])

export function streak(
  sessions: Session[],
  sets: SetEntry[],
  today: string,
): { count: number; week: { day: string; state: DayState }[] } {
  const withSets = new Set(sets.filter((s) => !s.deleted).map((s) => s.session_id))
  const qualifying = new Set<string>()
  for (const s of sessions) {
    if (s.deleted || s.kind !== 'gym' || !s.finished_at || !withSets.has(s.id)) continue
    qualifying.add(localDay(s.started_at))
  }
  const first = [...qualifying].sort()[0] ?? today

  const states = new Map<string, DayState>()
  // Only finished workouts add to the count; rest days keep it alive but never add.
  let count = 0
  for (let d = first; d <= today; d = addDays(d, 1)) {
    if (TRAINING.has(isoWeekday(d))) {
      if (qualifying.has(d)) {
        count++
        states.set(d, 'done')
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
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i)
    let state: DayState
    if (day > today) state = 'future'
    else state = states.get(day) ?? (TRAINING.has(isoWeekday(day)) ? 'future' : 'rest')
    return { day, state }
  })
  return { count, week }
}
