import { SKIP_PENALTY_XP } from './streak'
import type { Session, SetEntry } from './types'

export type ThemeId = 'grafite' | 'oceano' | 'floresta' | 'brasa' | 'ametista'

export function totalXp(input: {
  sets: SetEntry[]
  sessions: Session[]
  records: number
  fullWeeks: number
  /** Skipped days beyond the free ones of their week; each costs SKIP_PENALTY_XP. */
  penalizedSkips?: number
}): number {
  const sets = input.sets.filter((s) => !s.deleted).length
  const sessions = input.sessions.filter((s) => !s.deleted && s.kind === 'gym' && s.finished_at).length
  const gross = sets * 10 + sessions * 50 + input.records * 100 + input.fullWeeks * 200
  return Math.max(0, gross - (input.penalizedSkips ?? 0) * SKIP_PENALTY_XP)
}

export function level(xp: number): number {
  return Math.floor(Math.sqrt(xp / 100)) + 1
}

const THEMES: [number, ThemeId][] = [
  [1, 'grafite'],
  [2, 'oceano'],
  [4, 'floresta'],
  [6, 'brasa'],
  [8, 'ametista'],
]
const TITLES: [number, string][] = [
  [1, 'Iniciante'],
  [3, 'Constante'],
  [5, 'Disciplinado'],
  [7, 'Veterano'],
  [10, 'Referência do salão'],
]

export function unlocks(lvl: number): { themes: ThemeId[]; titles: string[] } {
  return {
    themes: THEMES.filter(([l]) => lvl >= l).map(([, t]) => t),
    titles: TITLES.filter(([l]) => lvl >= l).map(([, t]) => t),
  }
}

export interface Badge {
  id: string
  label: string
}

export function badges(input: { streak: number; records: number; fullWeeks: number }): Badge[] {
  const out: Badge[] = []
  for (const n of [7, 30, 66, 100]) {
    if (input.streak >= n) out.push({ id: `streak_${n}`, label: `Sequência de ${n} dias` })
  }
  for (const n of [1, 10, 50]) {
    if (input.records >= n) out.push({ id: `records_${n}`, label: `${n} ${n === 1 ? 'recorde' : 'recordes'}` })
  }
  for (const n of [1, 4, 12]) {
    if (input.fullWeeks >= n) {
      out.push({ id: `weeks_${n}`, label: `${n} ${n === 1 ? 'semana completa' : 'semanas completas'}` })
    }
  }
  return out
}
