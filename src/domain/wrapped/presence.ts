import type { State } from '../../data/store'
import { addDays, isoWeekday, mondayOf } from '../dates'
import { TRAINING, activeSkipDays, isTrainingDay, planWeek, qualifyingDays, type WeekPlan } from '../streak'
import { appStart, inRange, liveData } from './period'
import type { CalState, Range } from './types'

type Data = Pick<State, 'sessions' | 'sets' | 'skips'>

interface Ctx {
  done: Set<string>
  home: Set<string>
  start: string | null
  week: (day: string) => WeekPlan
}

const ctxCache = new WeakMap<object, Ctx>()

function ctx(state: Data): Ctx {
  const hit = ctxCache.get(state)
  if (hit) return hit
  const done = qualifyingDays(state.sessions, state.sets)
  const { sessions, sets } = liveData(state)
  const withSets = new Set(sets.map((s) => s.session_id))
  const home = new Set(
    sessions.filter((s) => s.kind === 'home' && withSets.has(s.id)).map((s) => liveData(state).sessionDay.get(s.id)!),
  )
  const skipDays = activeSkipDays(state.skips)
  const weeks = new Map<string, WeekPlan>()
  const week = (day: string) => {
    const m = mondayOf(day)
    let w = weeks.get(m)
    if (!w) {
      w = planWeek(m, skipDays, done)
      weeks.set(m, w)
    }
    return w
  }
  const out = { done, home, start: appStart(state), week }
  ctxCache.set(state, out)
  return out
}

/** One state per day from `from` to `to` (inclusive), following the app's streak rules. */
export function dayStates(state: Data, from: string, to: string, today: string): { day: string; state: CalState }[] {
  const c = ctx(state)
  const out: { day: string; state: CalState }[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) {
    let s: CalState
    if (!c.start || d < c.start) s = 'before'
    else if (d > today) s = 'future'
    else if (c.done.has(d)) s = 'gym'
    else if (c.home.has(d)) s = 'home'
    else {
      const w = c.week(d)
      if (w.skipped.has(d)) s = 'skipped'
      else if (isTrainingDay(d, w)) s = d === today ? 'pending' : 'missed'
      else s = 'rest'
    }
    out.push({ day: d, state: s })
  }
  return out
}

/** Done vs planned training days in the range. Skipped days are not planned; today counts only once done. */
export function adherence(state: Data, r: Range, today: string): { done: number; planned: number } | null {
  const c = ctx(state)
  if (!c.start) return null
  let done = 0
  let planned = 0
  const from = r.from > c.start ? r.from : c.start
  const to = r.to < today ? r.to : today
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const w = c.week(d)
    if (!isTrainingDay(d, w) || w.skipped.has(d)) continue
    if (c.done.has(d)) {
      done++
      planned++
    } else if (d !== today) {
      planned++
    }
  }
  return planned > 0 ? { done, planned } : null
}

/** Highest streak count reached on any day of the range, counted with the same rules as `streak()`. */
export function longestStreak(state: Data, r: Range, today: string): number {
  const c = ctx(state)
  const first = [...c.done].sort()[0]
  if (!first) return 0
  const end = r.to < today ? r.to : today
  let count = 0
  let best = 0
  for (let d = first; d <= end; d = addDays(d, 1)) {
    // Only the part of a streak inside the period counts; a run carried in from before restarts here.
    if (d === r.from) count = 0
    const w = c.week(d)
    if (isTrainingDay(d, w)) {
      if (c.done.has(d)) count++
      else if (w.skipped.has(d)) {
        if (w.penalized.has(d)) count = Math.max(0, count - 1)
      } else if (d !== today) count = 0
    }
    if (d >= r.from && count > best) best = count
  }
  return best
}

/** Weeks whose five regular training days were all done, assigned to the period holding their Thursday. */
export function fullWeeksIn(state: Data, r: Range): number {
  const c = ctx(state)
  const mondays = new Set([...c.done].map(mondayOf))
  let n = 0
  for (const m of mondays) {
    if (!inRange(addDays(m, 3), r)) continue
    if ([...TRAINING].every((wd) => c.done.has(addDays(m, wd - 1)))) n++
  }
  return n
}

const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

function localMinutes(iso: string): number {
  const [h, m] = timeFmt.format(new Date(iso)).split(':').map(Number)
  return h * 60 + m
}

/** Gym sessions that made a day count (finished, with sets), inside the range. */
function doneSessions(state: Data, r: Range) {
  const { sessions, sets, sessionDay } = liveData(state)
  const withSets = new Set(sets.map((s) => s.session_id))
  return sessions.filter((s) => s.kind === 'gym' && s.finished_at && withSets.has(s.id) && inRange(sessionDay.get(s.id)!, r))
}

/** Most frequent weekday of done days and the median start time, rounded to 30 minutes. */
export function habit(state: Data, r: Range): { weekday: number; time: string; sessions: number } | null {
  const c = ctx(state)
  const days = [...c.done].filter((d) => inRange(d, r))
  if (days.length < 3) return null
  const freq = new Map<number, number>()
  for (const d of days) freq.set(isoWeekday(d), (freq.get(isoWeekday(d)) ?? 0) + 1)
  let weekday = 0
  let top = -1
  for (const [wd, n] of [...freq].sort((a, b) => a[0] - b[0])) {
    if (n > top) {
      top = n
      weekday = wd
    }
  }
  const mins = doneSessions(state, r).map((s) => localMinutes(s.started_at)).sort((a, b) => a - b)
  const mid = mins.length % 2 ? mins[(mins.length - 1) / 2] : (mins[mins.length / 2 - 1] + mins[mins.length / 2]) / 2
  const rounded = (Math.round(mid / 30) * 30) % (24 * 60)
  const time = `${String(Math.floor(rounded / 60)).padStart(2, '0')}:${String(rounded % 60).padStart(2, '0')}`
  return { weekday, time, sessions: days.length }
}

export function gymTime(state: Data, r: Range): { hours: number; longest: { minutes: number; day: string } } | null {
  const ss = doneSessions(state, r)
  if (ss.length === 0) return null
  const { sessionDay } = liveData(state)
  let total = 0
  let longest = { minutes: 0, day: '' }
  for (const s of ss) {
    const m = Math.max(0, (Date.parse(s.finished_at!) - Date.parse(s.started_at)) / 60000)
    total += m
    if (m > longest.minutes) longest = { minutes: Math.round(m), day: sessionDay.get(s.id)! }
  }
  if (total === 0) return null
  return { hours: total / 60, longest }
}

/** Justified skips inside the range (a skipped day that was trained anyway does not count). */
export function skipsIn(state: Data, r: Range): { count: number; reasons: { day: string; reason: string }[] } {
  const c = ctx(state)
  const reasons = state.skips
    .filter((s) => !s.deleted && inRange(s.day, r) && !c.done.has(s.day))
    .sort((a, b) => a.day.localeCompare(b.day))
    .map((s) => ({ day: s.day, reason: s.reason.trim() }))
  return { count: reasons.length, reasons }
}
