import type { State } from '../../data/store'
import { ex, plan, session, set } from '../fixtures'
import type { Exercise, Session, SetEntry, Skip, Weight } from '../types'

export interface Item {
  s: Session
  sets: SetEntry[]
}

let seq = 0

/** A finished session started at `day` 15:00Z (12:00 local) with the given sets. */
export function workout(day: string, sets: Partial<SetEntry>[] = [{}], extra: Partial<Session> = {}): Item {
  const id = `s${++seq}`
  const started = `${day}T15:00:00Z`
  const s = session({ id, started_at: started, finished_at: `${day}T16:00:00Z`, ...extra })
  return {
    s,
    sets: sets.map((p, i) => set({ session_id: id, position: i + 1, created_at: `${day}T15:${String(10 + i).padStart(2, '0')}:00Z`, ...p })),
  }
}

export function state(items: Item[], extra: { exercises?: Exercise[]; weights?: Weight[]; skips?: Skip[] } = {}): State {
  const p = plan()
  p.exercises = extra.exercises ?? [ex({ id: 'ex1', name: 'Supino', muscles: [{ muscle: 'chest', weight: 1 }] })]
  return {
    plan: p,
    sessions: items.map((i) => i.s),
    sets: items.flatMap((i) => i.sets),
    weights: extra.weights ?? [],
    skips: extra.skips ?? [],
  }
}

export function weight(day: string, kg: number): Weight {
  return { day, kg, updated_at: `${day}T10:00:00Z`, deleted: false }
}

export function skip(day: string, reason = 'Plantão no trabalho'): Skip {
  return { day, reason, updated_at: `${day}T10:00:00Z`, deleted: false }
}
