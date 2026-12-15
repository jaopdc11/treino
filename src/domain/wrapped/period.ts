import type { State } from '../../data/store'
import { localDay } from '../dates'
import type { Session, SetEntry } from '../types'
import type { Period, Range } from './types'

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

export function monthName(month: number): string {
  return MONTHS[month - 1]
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function periodRange(p: Period, today: string): Range {
  const from = p.kind === 'month' ? `${p.year}-${pad(p.month)}-01` : `${p.year}-01-01`
  const end = p.kind === 'month' ? `${p.year}-${pad(p.month)}-${pad(lastDayOfMonth(p.year, p.month))}` : `${p.year}-12-31`
  const partial = today >= from && today <= end
  return { from, to: partial ? today : end, partial }
}

export function periodLabel(p: Period): string {
  return p.kind === 'month' ? `${monthName(p.month)} de ${p.year}` : String(p.year)
}

export function periodKey(p: Period): string {
  return p.kind === 'month' ? `${p.year}-${pad(p.month)}` : String(p.year)
}

export interface LiveData {
  sessions: Session[]
  sets: SetEntry[]
  /** Local start day of each live session. */
  sessionDay: Map<string, string>
}

const liveCache = new WeakMap<object, LiveData>()

/** Live sessions and the live sets that belong to live sessions. Cached per state object. */
export function liveData(state: Pick<State, 'sessions' | 'sets'>): LiveData {
  const hit = liveCache.get(state)
  if (hit) return hit
  const sessions = state.sessions.filter((s) => !s.deleted)
  const sessionDay = new Map(sessions.map((s) => [s.id, localDay(s.started_at)]))
  const sets = state.sets.filter((s) => !s.deleted && sessionDay.has(s.session_id))
  const out = { sessions, sets, sessionDay }
  liveCache.set(state, out)
  return out
}

/** Days that have a live session with at least one live set. */
export function activeDays(state: Pick<State, 'sessions' | 'sets'>): Set<string> {
  const { sets, sessionDay } = liveData(state)
  return new Set(sets.map((s) => sessionDay.get(s.session_id)!))
}

/** First day with a live session holding a live set: the app's start. */
export function appStart(state: Pick<State, 'sessions' | 'sets'>): string | null {
  return [...activeDays(state)].sort()[0] ?? null
}

export function inRange(day: string, r: Range): boolean {
  return day >= r.from && day <= r.to
}

/** Live sets whose session started inside the range. */
export function setsIn(state: Pick<State, 'sessions' | 'sets'>, r: Range): SetEntry[] {
  const { sets, sessionDay } = liveData(state)
  return sets.filter((s) => inRange(sessionDay.get(s.session_id)!, r))
}

export function availablePeriods(state: Pick<State, 'sessions' | 'sets'>, today: string): { period: Period; partial: boolean }[] {
  const days = [...activeDays(state)].filter((d) => d <= today)
  const months = new Set(days.map((d) => d.slice(0, 7)))
  const years = [...new Set(days.map((d) => Number(d.slice(0, 4))))].sort((a, b) => b - a)
  const out: { period: Period; partial: boolean }[] = []
  for (const year of years) {
    const yp: Period = { kind: 'year', year }
    out.push({ period: yp, partial: periodRange(yp, today).partial })
    const ms = [...months].filter((m) => m.startsWith(`${year}-`)).map((m) => Number(m.slice(5))).sort((a, b) => b - a)
    for (const month of ms) {
      const mp: Period = { kind: 'month', year, month }
      out.push({ period: mp, partial: periodRange(mp, today).partial })
    }
  }
  return out
}
