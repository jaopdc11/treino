import type { State } from '../../data/store'
import { addDays, localDay } from '../dates'
import { muscleLabel } from '../muscles'
import { penalizedSkips, qualifyingDays } from '../streak'
import { countFullWeeks, countRecords } from '../summary'
import { movingAverage7 } from '../weight'
import { level, totalXp } from '../xp'
import { setsIn } from './period'
import type { Range } from './types'

/** Fractional sets per muscle over the range (1 for direct work, 0.5 for indirect), as in `weeklyVolume`. */
export function muscles(
  state: Pick<State, 'plan' | 'sessions' | 'sets'>,
  r: Range,
): { bars: { key: string; label: string; value: number }[]; top: string; least: string } | null {
  if (!state.plan) return null
  const list = setsIn(state, r)
  if (list.length === 0) return null
  const map = new Map(state.plan.exercises.map((e) => [e.id, e.muscles]))
  const vol = new Map<string, number>()
  for (const s of list) for (const m of map.get(s.exercise_id) ?? []) vol.set(m.muscle, (vol.get(m.muscle) ?? 0) + m.weight)
  const bars = [...vol]
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key, value]) => ({ key, label: muscleLabel(key), value }))
  if (bars.length === 0) return null
  const planned = new Set<string>()
  for (const w of state.plan.workouts) for (const we of w.exercises) for (const m of map.get(we.exercise_id) ?? []) planned.add(m.muscle)
  let least = bars[bars.length - 1].key
  let leastV = Infinity
  for (const key of [...planned].sort()) {
    const v = vol.get(key) ?? 0
    if (v < leastV) {
      leastV = v
      least = key
    }
  }
  return { bars, top: bars[0].label, least: muscleLabel(least) }
}

/** 7-day moving average at the first and at the last weigh-in day of the range. Needs two different days. */
export function weightChange(state: Pick<State, 'weights'>, r: Range): { start: number; end: number; diff: number } | null {
  const days = state.weights.filter((w) => !w.deleted && w.day >= r.from && w.day <= r.to).map((w) => w.day).sort()
  if (days.length < 2 || days[0] === days[days.length - 1]) return null
  const start = movingAverage7(state.weights, days[0])
  const end = movingAverage7(state.weights, days[days.length - 1])
  if (start === null || end === null) return null
  return { start, end, diff: end - start }
}

/** XP of everything up to and including `day`, with the same formula as the profile screen. */
export function xpUpTo(state: Pick<State, 'sessions' | 'sets' | 'skips'>, day: string): number {
  const sessions = state.sessions.filter((s) => localDay(s.started_at) <= day)
  const ids = new Set(sessions.map((s) => s.id))
  const sets = state.sets.filter((s) => ids.has(s.session_id))
  const skips = state.skips.filter((s) => s.day <= day)
  return totalXp({
    sets,
    sessions,
    records: countRecords(sets),
    fullWeeks: countFullWeeks(sessions, sets),
    penalizedSkips: penalizedSkips(skips, qualifyingDays(sessions, sets)),
  })
}

export function xpGain(state: Pick<State, 'sessions' | 'sets' | 'skips'>, r: Range): { gained: number; level: number } {
  const end = xpUpTo(state, r.to)
  const start = xpUpTo(state, addDays(r.from, -1))
  return { gained: Math.max(0, end - start), level: level(end) }
}
