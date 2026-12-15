import type { State } from '../../data/store'
import { mondayOf } from '../dates'
import { qualifyingDays } from '../streak'
import { e1rm } from '../trend'
import { muscles, weightChange, xpGain } from './body'
import { activeDays, appStart, inRange, liveData, periodLabel, periodRange, setsIn } from './period'
import { adherence, dayStates, fullWeeksIn, gymTime, habit, longestStreak, skipsIn } from './presence'
import { exerciseName, recordsIn, tonnage, totals, effort, work } from './strength'
import type { Jump, Period, Range, SummaryItem, WrappedCard } from './types'

/** Profile thresholds: the first label whose rule holds wins, in this order. */
export const PROFILE_RULES = {
  /** Constante: share of planned workouts done, with a minimum of planned days so a short month does not qualify by luck. */
  constantMin: 0.9,
  constantMinPlanned: 4,
  /** Em progressão: records in the period, or the biggest estimated-1RM rise. */
  progressRecords: 5,
  progressJump: 0.05,
  /** Volume alto: average logged sets per week with training. */
  volumeWeeklySets: 60,
}

export function tonnes(kg: number): string {
  return `${(kg / 1000).toFixed(1).replace('.', ',')} t`
}

function int(n: number): string {
  return Math.round(n).toLocaleString('pt-BR')
}

function pct(x: number): string {
  return `${Math.round(x * 100)}%`
}

export function profile(input: {
  adherence: { done: number; planned: number } | null
  records: number
  jump: Jump | null
  weeklySets: number
  workouts: number
}): { label: string; criterion: string } {
  const R = PROFILE_RULES
  const a = input.adherence
  if (a && a.planned >= R.constantMinPlanned && a.done / a.planned >= R.constantMin) {
    return { label: 'Constante', criterion: `${a.done} de ${a.planned} treinos previstos (${pct(a.done / a.planned)})` }
  }
  if (input.records >= R.progressRecords || (input.jump && input.jump.pct >= R.progressJump)) {
    const parts = [`${input.records} ${input.records === 1 ? 'recorde' : 'recordes'}`]
    if (input.jump) parts.push(`+${pct(input.jump.pct)} de força estimada em ${input.jump.name}`)
    return { label: 'Em progressão', criterion: parts.join(' · ') }
  }
  if (input.weeklySets >= R.volumeWeeklySets) {
    return { label: 'Volume alto', criterion: `${int(input.weeklySets)} séries por semana de treino, em média` }
  }
  return { label: 'Em andamento', criterion: `${input.workouts} ${input.workouts === 1 ? 'treino' : 'treinos'} no período` }
}

function weeklySets(state: State, r: Range): number {
  const sets = setsIn(state, r)
  const { sessionDay } = liveData(state)
  const weeks = new Set(sets.map((s) => mondayOf(sessionDay.get(s.session_id)!)))
  return weeks.size ? sets.length / weeks.size : 0
}

function monthsStrip(state: State, year: number, today: string): Extract<WrappedCard, { type: 'months' }> {
  const done = qualifyingDays(state.sessions, state.sets)
  const months = Array.from({ length: 12 }, (_, i) => {
    const r = periodRange({ kind: 'month', year, month: i + 1 }, today)
    if (r.from > today) return { month: i + 1, workouts: 0, tonnage: 0 }
    return {
      month: i + 1,
      workouts: [...done].filter((d) => inRange(d, r)).length,
      tonnage: tonnage(state, r)?.kg ?? 0,
    }
  })
  const max = Math.max(...months.map((m) => m.tonnage))
  return { type: 'months', year, months, best: max > 0 ? months.find((m) => m.tonnage === max)!.month : null }
}

function strengthYear(state: State, r: Range): Extract<WrappedCard, { type: 'strengthYear' }> | null {
  const { sessionDay } = liveData(state)
  const list = setsIn(state, r).filter((s) => s.weight_kg > 0)
  const sessionsPerEx = new Map<string, Set<string>>()
  for (const s of list) {
    const set = sessionsPerEx.get(s.exercise_id) ?? new Set()
    set.add(s.session_id)
    sessionsPerEx.set(s.exercise_id, set)
  }
  const chosen = [...sessionsPerEx]
    .filter(([, ss]) => ss.size >= 2)
    .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]))
    .slice(0, 4)
    .map(([id]) => id)
  if (chosen.length === 0) return null
  const series = chosen.map((id) => {
    const best = new Map<string, number>()
    for (const s of list) {
      if (s.exercise_id !== id) continue
      const d = sessionDay.get(s.session_id)!
      best.set(d, Math.max(best.get(d) ?? 0, e1rm(s)))
    }
    return { name: exerciseName(state, id), points: [...best].sort((a, b) => a[0].localeCompare(b[0])).map(([day, v]) => ({ day, e1rm: v })) }
  })
  return { type: 'strengthYear', series }
}

function milestones(state: State, r: Range): Extract<WrappedCard, { type: 'milestones' }> | null {
  const items: { label: string; day: string }[] = []
  const start = appStart(state)
  if (start && inRange(start, r)) items.push({ label: 'Primeiro treino registrado', day: start })
  const done = [...qualifyingDays(state.sessions, state.sets)].sort()
  if (done.length >= 100 && inRange(done[99], r)) items.push({ label: 'Centésimo treino', day: done[99] })
  const { sets, sessionDay } = liveData(state)
  const run = new Map<string, { max: number; reps: number }>()
  const firstRecord = new Map<string, string>()
  for (const s of [...sets].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const cur = run.get(s.exercise_id)
    const day = sessionDay.get(s.session_id)!
    const isRec = !!cur && (s.weight_kg > cur.max || (s.weight_kg === cur.max && s.reps > cur.reps))
    if (isRec && !firstRecord.has(s.exercise_id)) firstRecord.set(s.exercise_id, day)
    if (!cur || s.weight_kg > cur.max) run.set(s.exercise_id, { max: s.weight_kg, reps: s.reps })
    else if (s.weight_kg === cur.max && s.reps > cur.reps) cur.reps = s.reps
  }
  // First record ever of each exercise, listed only when it happened in this year.
  for (const [id, day] of firstRecord) if (inRange(day, r)) items.push({ label: `Primeiro recorde: ${exerciseName(state, id)}`, day })
  if (items.length === 0) return null
  items.sort((a, b) => a.day.localeCompare(b.day) || a.label.localeCompare(b.label))
  return { type: 'milestones', items }
}

/** Year over year, only when the previous year has sessions in at least 6 different months. */
function yoy(state: State, year: number, r: Range, today: string): Extract<WrappedCard, { type: 'yoy' }> | null {
  const prevMonths = new Set([...activeDays(state)].filter((d) => d.startsWith(`${year - 1}-`)).map((d) => d.slice(0, 7)))
  if (prevMonths.size < 6) return null
  const pr = periodRange({ kind: 'year', year: year - 1 }, today)
  const done = qualifyingDays(state.sessions, state.sets)
  const workouts = (x: Range) => [...done].filter((d) => inRange(d, x)).length
  const hours = (x: Range) => gymTime(state, x)?.hours ?? 0
  return {
    type: 'yoy',
    previous: year - 1,
    rows: [
      { label: 'Treinos', prev: int(workouts(pr)), cur: int(workouts(r)) },
      { label: 'Tonelagem', prev: tonnes(tonnage(state, pr)?.kg ?? 0), cur: tonnes(tonnage(state, r)?.kg ?? 0) },
      { label: 'Recordes', prev: int(recordsIn(state, pr).count), cur: int(recordsIn(state, r).count) },
      { label: 'Horas de treino', prev: int(hours(pr)), cur: int(hours(r)) },
    ],
  }
}

/** Cards of a period, in display order. Cards without enough data are left out. */
export function buildWrapped(state: State, period: Period, today: string): WrappedCard[] {
  const r = periodRange(period, today)
  const label = periodLabel(period)
  const cards: WrappedCard[] = [{ type: 'opening', label, kind: period.kind, partial: r.partial, until: r.to }]
  if (r.from > today || ![...activeDays(state)].some((d) => inRange(d, r))) return cards

  const push = (c: WrappedCard | null) => {
    if (c) cards.push(c)
  }

  if (period.kind === 'month') {
    const end = periodRange(period, '9999-12-31').to // whole month, future days included
    cards.push({ type: 'calendar', year: period.year, month: period.month, days: dayStates(state, r.from, end, today) })
  } else {
    cards.push(monthsStrip(state, period.year, today))
  }

  const adh = adherence(state, r, today)
  if (adh) cards.push({ type: 'adherence', ...adh })

  const longest = longestStreak(state, r, today)
  const fullWeeks = fullWeeksIn(state, r)
  if (longest > 0 || fullWeeks > 0) cards.push({ type: 'streak', longest, fullWeeks })

  const h = habit(state, r)
  if (h) cards.push({ type: 'habit', ...h })

  const t = gymTime(state, r)
  if (t) cards.push({ type: 'time', ...t })

  if (adh) cards.push({ type: 'skips', ...skipsIn(state, r) })

  const rec = recordsIn(state, r)
  if (rec.count > 0 || rec.jump) cards.push({ type: 'records', ...rec })
  if (rec.jump) cards.push({ type: 'beforeAfter', jump: rec.jump })

  if (period.kind === 'year') push(strengthYear(state, r))

  const ton = tonnage(state, r)
  if (ton) cards.push({ type: 'tonnage', ...ton })

  const w = work(state, r)
  if (w) cards.push({ type: 'work', ...w })

  const tot = totals(state, r)
  if (tot) cards.push({ type: 'totals', ...tot })

  const mus = muscles(state, r)
  if (mus) cards.push({ type: 'muscles', ...mus })

  const wc = weightChange(state, r)
  if (wc) cards.push({ type: 'weight', ...wc })

  const eff = effort(state, r)
  if (eff) cards.push({ type: 'effort', ...eff })

  const xp = xpGain(state, r)
  if (xp.gained > 0) cards.push({ type: 'xp', ...xp })

  if (period.kind === 'year') {
    push(milestones(state, r))
    push(yoy(state, period.year, r, today))
  }

  const workouts = [...qualifyingDays(state.sessions, state.sets)].filter((d) => inRange(d, r)).length
  const prof = profile({ adherence: adh, records: rec.count, jump: rec.jump, weeklySets: weeklySets(state, r), workouts })
  cards.push({ type: 'profile', ...prof })

  const items: SummaryItem[] = [
    { label: 'Treinos', value: adh ? `${adh.done} de ${adh.planned}` : int(workouts) },
    { label: 'Maior sequência', value: `${longest} ${longest === 1 ? 'dia' : 'dias'}` },
    { label: 'Recordes', value: int(rec.count) },
  ]
  if (ton) items.push({ label: 'Tonelagem', value: tonnes(ton.kg) })
  if (mus) items.push({ label: 'Músculo mais treinado', value: mus.top })
  items.push({ label: 'Perfil', value: prof.label })
  cards.push({ type: 'summary', label, items })
  return cards
}
