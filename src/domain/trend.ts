import { localDay } from './dates'
import type { Session, SetEntry } from './types'

export function e1rm(s: SetEntry): number {
  return s.weight_kg * (1 + s.reps / 30)
}

export function performanceDrop(
  sets: SetEntry[],
  sessions: Session[],
  exerciseId: string,
): { dropping: boolean; series: { day: string; e1rm: number }[] } {
  const bySession = new Map<string, Session>()
  for (const s of sessions) if (!s.deleted) bySession.set(s.id, s)
  const best = new Map<string, number>()
  for (const st of sets) {
    if (st.deleted || st.exercise_id !== exerciseId || !bySession.has(st.session_id)) continue
    best.set(st.session_id, Math.max(best.get(st.session_id) ?? 0, e1rm(st)))
  }
  const series = [...best.entries()]
    .map(([id, v]) => ({ at: bySession.get(id)!.started_at, e1rm: v }))
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((x) => ({ day: localDay(x.at), e1rm: x.e1rm }))
  if (series.length < 6) return { dropping: false, series }
  const n = series.length
  const lastTwo = (series[n - 1].e1rm + series[n - 2].e1rm) / 2
  const before = Math.max(...series.slice(n - 6, n - 2).map((x) => x.e1rm))
  return { dropping: lastTwo < 0.95 * before, series }
}
