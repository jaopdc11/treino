import { addDays, isoWeekday, localDay, mondayOf } from './dates'
import { isRecord } from './records'
import { penalizedSkips, qualifyingDays, streak } from './streak'
import type { Session, SetEntry, Skip } from './types'
import { badges, level, totalXp, unlocks } from './xp'

const TRAINING = [1, 2, 4, 5, 6]

/** Number of sets that beat every earlier set (by creation time) of the same exercise. */
export function countRecords(sets: SetEntry[]): number {
  const live = sets.filter((s) => !s.deleted).sort((a, b) => a.created_at.localeCompare(b.created_at))
  const seen = new Map<string, SetEntry[]>()
  let n = 0
  for (const s of live) {
    const prior = seen.get(s.exercise_id) ?? []
    if (isRecord(prior, s)) n++
    seen.set(s.exercise_id, [...prior, s])
  }
  return n
}

/** Calendar weeks (Mon–Sun, already closed or fully done) in which all five training days were completed. */
export function countFullWeeks(sessions: Session[], sets: SetEntry[]): number {
  const withSets = new Set(sets.filter((s) => !s.deleted).map((s) => s.session_id))
  const days = new Set<string>()
  for (const s of sessions) {
    if (s.deleted || s.kind !== 'gym' || !s.finished_at || !withSets.has(s.id)) continue
    days.add(localDay(s.started_at))
  }
  const weeks = new Set([...days].map(mondayOf))
  let n = 0
  for (const monday of weeks) {
    const ok = TRAINING.every((wd) => days.has(addDays(monday, wd - 1)))
    if (ok) n++
  }
  return n
}

export function summary(sessions: Session[], sets: SetEntry[], today: string, skips: Skip[] = []) {
  const st = streak(sessions, sets, today, skips)
  const records = countRecords(sets)
  const fullWeeks = countFullWeeks(sessions, sets)
  const penalized = penalizedSkips(skips, qualifyingDays(sessions, sets))
  const xp = totalXp({ sets, sessions, records, fullWeeks, penalizedSkips: penalized })
  const lvl = level(xp)
  const levelFloor = (lvl - 1) ** 2 * 100
  const levelCeil = lvl ** 2 * 100
  return {
    streak: st,
    records,
    fullWeeks,
    penalizedSkips: penalized,
    xp,
    level: lvl,
    progress: (xp - levelFloor) / (levelCeil - levelFloor),
    toNext: levelCeil - xp,
    unlocks: unlocks(lvl),
    badges: badges({ streak: st.count, records, fullWeeks }),
  }
}

export function isRestDay(today: string): boolean {
  return !TRAINING.includes(isoWeekday(today))
}
