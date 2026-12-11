import { addDays, localDay } from './dates'
import type { Plan, Session, SetEntry } from './types'

export function weeklyVolume(
  plan: Plan,
  sessions: Session[],
  sets: SetEntry[],
  weekStart: string,
): Record<string, number> {
  const weekEnd = addDays(weekStart, 6)
  const inWeek = new Set<string>()
  for (const s of sessions) {
    if (s.deleted) continue
    const d = localDay(s.started_at)
    if (d >= weekStart && d <= weekEnd) inWeek.add(s.id)
  }
  const muscles = new Map(plan.exercises.map((e) => [e.id, e.muscles]))
  const out: Record<string, number> = {}
  for (const st of sets) {
    if (st.deleted || !inWeek.has(st.session_id)) continue
    for (const m of muscles.get(st.exercise_id) ?? []) {
      out[m.muscle] = (out[m.muscle] ?? 0) + m.weight
    }
  }
  return out
}
