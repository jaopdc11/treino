export type Period = { kind: 'month'; year: number; month: number } | { kind: 'year'; year: number }

/** Inclusive day range (YYYY-MM-DD). `to` is clipped to today; `partial` when the period is not over yet. */
export interface Range {
  from: string
  to: string
  partial: boolean
}

export type CalState = 'gym' | 'home' | 'skipped' | 'missed' | 'rest' | 'pending' | 'future' | 'before'

export interface TopSet {
  kg: number
  reps: number
  day: string
}

export interface Jump {
  exerciseId: string
  name: string
  /** Relative rise of the best estimated 1RM, e.g. 0.1 = +10 %. */
  pct: number
  /** Whether `pct` compares against data before the period (else first vs last session inside it). */
  againstBefore: boolean
  /** Before/after card: first and last session of the period, or (single session) best before vs best inside. */
  display: 'sessions' | 'best'
  first: TopSet
  last: TopSet
  /** Rise from `first` to `last`, as shown on the before/after card. */
  displayPct: number
}

export interface SummaryItem {
  label: string
  value: string
}

export type WrappedCard =
  | { type: 'opening'; label: string; kind: Period['kind']; partial: boolean; until: string }
  | { type: 'calendar'; year: number; month: number; days: { day: string; state: CalState }[] }
  | { type: 'months'; year: number; months: { month: number; workouts: number; tonnage: number }[]; best: number | null }
  | { type: 'adherence'; done: number; planned: number }
  | { type: 'streak'; longest: number; fullWeeks: number }
  | { type: 'habit'; weekday: number; time: string; sessions: number }
  | { type: 'time'; hours: number; longest: { minutes: number; day: string } }
  | { type: 'skips'; count: number; reasons: { day: string; reason: string }[] }
  | { type: 'records'; count: number; jump: Jump | null }
  | { type: 'beforeAfter'; jump: Jump }
  | { type: 'strengthYear'; series: { name: string; points: { day: string; e1rm: number }[] }[] }
  | { type: 'tonnage'; kg: number; bodyTimes: number | null }
  | { type: 'work'; kj: number; coverage: number }
  | { type: 'totals'; sets: number; reps: number; top: { name: string; sets: number } }
  | { type: 'muscles'; bars: { key: string; label: string; value: number }[]; top: string; least: string }
  | { type: 'weight'; start: number; end: number; diff: number }
  | { type: 'effort'; avgRir: number; hardest: { name: string; kg: number; reps: number } | null }
  | { type: 'xp'; gained: number; level: number }
  | { type: 'milestones'; items: { label: string; day: string }[] }
  | { type: 'yoy'; previous: number; rows: { label: string; prev: string; cur: string }[] }
  | { type: 'profile'; label: string; criterion: string }
  | { type: 'summary'; label: string; items: SummaryItem[] }

export type CardType = WrappedCard['type']
