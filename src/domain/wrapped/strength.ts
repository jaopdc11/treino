import type { State } from '../../data/store'
import { e1rm } from '../trend'
import type { Exercise, SetEntry } from '../types'
import { movingAverage7 } from '../weight'
import { liveData, setsIn } from './period'
import { ROM_M } from './rom'
import type { Jump, Range, TopSet } from './types'

type Data = Pick<State, 'plan' | 'sessions' | 'sets' | 'weights'>

export const G = 9.81

function exercises(state: Data): Map<string, Exercise> {
  return new Map((state.plan?.exercises ?? []).map((e) => [e.id, e]))
}

export function exerciseName(state: Data, id: string): string {
  return exercises(state).get(id)?.name ?? id
}

/** Weighted sets carry load; bodyweight sets are stored with weight_kg = 0. */
function weighted(s: SetEntry): boolean {
  return s.weight_kg > 0
}

function sides(ex: Exercise | undefined): number {
  return ex?.unilateral ? 2 : 1
}

function byCreation(a: SetEntry, b: SetEntry): number {
  return a.created_at.localeCompare(b.created_at)
}

/**
 * Records set inside the range, with the same rule as `isRecord` (heavier than every earlier set of the
 * exercise, or as heavy with more reps), plus the exercise whose best estimated 1RM rose the most.
 */
export function recordsIn(state: Data, r: Range): { count: number; jump: Jump | null } {
  const { sets, sessionDay } = liveData(state)
  const sorted = [...sets].sort(byCreation)
  const run = new Map<string, { max: number; reps: number }>()
  let count = 0
  for (const s of sorted) {
    const cur = run.get(s.exercise_id)
    const day = sessionDay.get(s.session_id)!
    const isRec = !!cur && (s.weight_kg > cur.max || (s.weight_kg === cur.max && s.reps > cur.reps))
    if (isRec && day >= r.from && day <= r.to) count++
    if (!cur || s.weight_kg > cur.max) run.set(s.exercise_id, { max: s.weight_kg, reps: s.reps })
    else if (s.weight_kg === cur.max && s.reps > cur.reps) cur.reps = s.reps
  }
  return { count, jump: biggestJump(state, r) }
}

function est(t: TopSet): number {
  return e1rm({ weight_kg: t.kg, reps: t.reps } as SetEntry)
}

function top(sets: SetEntry[], day: (s: SetEntry) => string): TopSet {
  let best = sets[0]
  for (const s of sets) if (e1rm(s) > e1rm(best)) best = s
  return { kg: best.weight_kg, reps: best.reps, day: day(best) }
}

function biggestJump(state: Data, r: Range): Jump | null {
  const { sets, sessionDay, sessions } = liveData(state)
  const started = new Map(sessions.map((s) => [s.id, s.started_at]))
  const dayOf = (s: SetEntry) => sessionDay.get(s.session_id)!
  const byEx = new Map<string, SetEntry[]>()
  for (const s of sets) {
    if (!weighted(s) || dayOf(s) > r.to) continue
    const list = byEx.get(s.exercise_id) ?? []
    list.push(s)
    byEx.set(s.exercise_id, list)
  }
  let best: Jump | null = null
  for (const [exerciseId, list] of byEx) {
    const inside = list.filter((s) => dayOf(s) >= r.from)
    if (inside.length === 0) continue
    const before = list.filter((s) => dayOf(s) < r.from)
    const againstBefore = before.length > 0
    const order = [...new Set(inside.map((s) => s.session_id))].sort((x, y) => (started.get(x)! < started.get(y)! ? -1 : 1))
    if (!againstBefore && order.length < 2) continue
    // Headline rise: best before the period vs best inside it, or first vs last session when there is no history.
    const firstSession = top(inside.filter((s) => s.session_id === order[0]), dayOf)
    const lastSession = top(inside.filter((s) => s.session_id === order[order.length - 1]), dayOf)
    const pct = againstBefore ? est(top(inside, dayOf)) / est(top(before, dayOf)) - 1 : est(lastSession) / est(firstSession) - 1
    // What the before/after card shows: first and last session of the period; with a single session, best before vs best inside.
    const display = order.length >= 2 ? 'sessions' : 'best'
    const first = display === 'sessions' ? firstSession : top(before, dayOf)
    const last = display === 'sessions' ? lastSession : top(inside, dayOf)
    const cand = { pct, againstBefore, display, first, last, displayPct: est(last) / est(first) - 1 } as const
    if (cand.pct > 1e-9 && (!best || cand.pct > best.pct)) best = { exerciseId, name: exerciseName(state, exerciseId), ...cand }
  }
  return best
}

/** Body weight to compare against: the 7-day average at `day`, else the latest weigh-in up to it. */
export function bodyWeightAt(state: Pick<State, 'weights'>, day: string): number | null {
  const avg = movingAverage7(state.weights, day)
  if (avg !== null) return avg
  const live = state.weights.filter((w) => !w.deleted).sort((a, b) => b.day.localeCompare(a.day))
  // Latest weigh-in up to `day`; for a period before the first weigh-in, the latest one available.
  return (live.find((w) => w.day <= day) ?? live[0])?.kg ?? null
}

export function tonnage(state: Data, r: Range): { kg: number; bodyTimes: number | null } | null {
  const ex = exercises(state)
  let kg = 0
  for (const s of setsIn(state, r)) if (weighted(s)) kg += s.weight_kg * s.reps * sides(ex.get(s.exercise_id))
  if (kg === 0) return null
  const body = bodyWeightAt(state, r.to)
  return { kg, bodyTimes: body ? kg / body : null }
}

/** Mechanical work estimate: load × g × vertical travel × reps, over the sets whose exercise has a travel value. */
export function work(state: Data, r: Range): { kj: number; coverage: number } | null {
  const ex = exercises(state)
  const list = setsIn(state, r).filter(weighted)
  if (list.length === 0) return null
  let joules = 0
  let covered = 0
  for (const s of list) {
    const rom = ROM_M[s.exercise_id]
    if (rom === undefined) continue
    covered++
    joules += s.weight_kg * G * rom * s.reps * sides(ex.get(s.exercise_id))
  }
  const coverage = covered / list.length
  if (coverage < 0.5) return null
  return { kj: joules / 1000, coverage }
}

export function totals(state: Data, r: Range): { sets: number; reps: number; top: { name: string; sets: number } } | null {
  const list = setsIn(state, r)
  if (list.length === 0) return null
  const count = new Map<string, number>()
  let reps = 0
  for (const s of list) {
    reps += s.reps
    count.set(s.exercise_id, (count.get(s.exercise_id) ?? 0) + 1)
  }
  const [id, n] = [...count].sort((a, b) => b[1] - a[1] || exerciseName(state, a[0]).localeCompare(exerciseName(state, b[0])))[0]
  return { sets: list.length, reps, top: { name: exerciseName(state, id), sets: n } }
}

/** Average reps in reserve, and the RIR 0 set closest to the exercise's best estimated 1RM up to the range end. */
export function effort(state: Data, r: Range): { avgRir: number; hardest: { name: string; kg: number; reps: number } | null } | null {
  const list = setsIn(state, r)
  if (list.length === 0) return null
  const avgRir = list.reduce((a, s) => a + s.rir, 0) / list.length
  const { sets, sessionDay } = liveData(state)
  const bestUpTo = new Map<string, number>()
  for (const s of sets) {
    if (!weighted(s) || sessionDay.get(s.session_id)! > r.to) continue
    bestUpTo.set(s.exercise_id, Math.max(bestUpTo.get(s.exercise_id) ?? 0, e1rm(s)))
  }
  let hardest: { name: string; kg: number; reps: number; ratio: number } | null = null
  for (const s of list) {
    if (s.rir !== 0 || !weighted(s)) continue
    const ratio = e1rm(s) / (bestUpTo.get(s.exercise_id) || e1rm(s))
    if (!hardest || ratio > hardest.ratio || (ratio === hardest.ratio && s.weight_kg > hardest.kg)) {
      hardest = { name: exerciseName(state, s.exercise_id), kg: s.weight_kg, reps: s.reps, ratio }
    }
  }
  return { avgRir, hardest: hardest && { name: hardest.name, kg: hardest.kg, reps: hardest.reps } }
}
