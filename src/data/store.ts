import { get, set } from 'idb-keyval'
import type { Exercise, Plan, Session, SetEntry, Skip, Weight, WorkoutExercise } from '../domain/types'
import type { Snapshot } from './api'

/** Replacement of a workout's exercise list (PUT /workouts/{id}/exercises). */
export interface WorkoutListBody {
  id: string
  exercises: WorkoutExercise[]
  updated_at: string
}

export type Op =
  | { path: string; entity: 'session'; body: Session }
  | { path: string; entity: 'set'; body: SetEntry }
  | { path: string; entity: 'weight'; body: Weight }
  | { path: string; entity: 'exercise'; body: Exercise }
  | { path: string; entity: 'workout'; body: WorkoutListBody }
  | { path: string; entity: 'skip'; body: Skip }

export interface State {
  plan: Plan | null
  sessions: Session[]
  sets: SetEntry[]
  weights: Weight[]
  skips: Skip[]
}

export interface Store {
  state(): State
  subscribe(fn: () => void): () => void
  write(op: Op): Promise<void>
  /** Pending outbox, oldest first. */
  pending(): Op[]
  /**
   * Removes the oldest pending op (call after the server accepted or rejected it).
   * With `accepted`, the op is folded into the cached snapshot so it stays visible until the next pull.
   */
  dropFirst(accepted?: boolean): Promise<void>
  /** Replaces the plan and the server snapshot; pending ops stay applied on top. */
  replaceBase(plan: Plan, snapshot: Snapshot): Promise<void>
}

interface Base {
  sessions: Session[]
  sets: SetEntry[]
  weights: Weight[]
  skips: Skip[]
}

function upsert<T>(list: T[], item: T, same: (a: T) => boolean): T[] {
  const i = list.findIndex(same)
  if (i === -1) return [...list, item]
  const copy = list.slice()
  copy[i] = item
  return copy
}

function apply(base: Base, op: Op): Base {
  if (op.entity === 'session') {
    const b = op.body
    return { ...base, sessions: upsert(base.sessions, b, (x) => x.id === b.id) }
  }
  if (op.entity === 'set') {
    const b = op.body
    return { ...base, sets: upsert(base.sets, b, (x) => x.id === b.id) }
  }
  if (op.entity === 'weight') {
    const b = op.body
    return { ...base, weights: upsert(base.weights, b, (x) => x.day === b.day) }
  }
  if (op.entity === 'skip') {
    const b = op.body
    return { ...base, skips: upsert(base.skips, b, (x) => x.day === b.day) }
  }
  return base
}

/** Plan edits: upsert an exercise by id, or replace a workout's exercise list. */
export function applyPlan(plan: Plan | null, op: Op): Plan | null {
  if (!plan) return plan
  if (op.entity === 'exercise') {
    const b = op.body
    return { ...plan, exercises: upsert(plan.exercises, b, (x) => x.id === b.id) }
  }
  if (op.entity === 'workout') {
    const b = op.body
    return {
      ...plan,
      workouts: plan.workouts.map((w) => (w.id === b.id ? { ...w, exercises: b.exercises, updated_at: b.updated_at } : w)),
    }
  }
  return plan
}

const isPlanOp = (op: Op) => op.entity === 'exercise' || op.entity === 'workout'

/** Strictly newer; a missing or unparsable timestamp never wins. */
function newer(a: string | undefined, b: string | undefined): boolean {
  const x = Date.parse(a ?? '')
  const y = Date.parse(b ?? '')
  if (Number.isNaN(x)) return false
  if (Number.isNaN(y)) return true
  return x > y
}

/** Server rows win unless the cached row is newer (an accepted write the snapshot was taken before). */
function mergeNewer<T extends { updated_at: string }>(server: T[], local: T[], key: (x: T) => string): T[] {
  const out = new Map(server.map((x) => [key(x), x]))
  for (const l of local) {
    const s = out.get(key(l))
    if (!s || newer(l.updated_at, s.updated_at)) out.set(key(l), l)
  }
  return [...out.values()]
}

/**
 * Same rule for the plan: newer cached exercises and workout lists survive a pull. Workouts are only
 * edited (never created) by the app, so the server decides which workouts exist.
 */
export function mergePlan(server: Plan, local: Plan | null): Plan {
  if (!local) return server
  const localW = new Map(local.workouts.map((w) => [w.id, w]))
  return {
    exercises: mergeNewer(server.exercises, local.exercises, (x) => x.id),
    workouts: server.workouts.map((w) => {
      const l = localW.get(w.id)
      return l && newer(l.updated_at, w.updated_at) ? { ...w, exercises: l.exercises, updated_at: l.updated_at } : w
    }),
  }
}

export interface StoreOptions {
  /** Called after every write (and on creation, if ops are pending) so the app can trigger a flush. */
  onWrite?: (store: Store) => void
}

export async function createStore(opts: StoreOptions = {}): Promise<Store> {
  let plan = (await get<Plan>('plan')) ?? null
  const snap = await get<Snapshot>('snapshot')
  let base: Base = {
    sessions: snap?.sessions ?? [],
    sets: snap?.sets ?? [],
    weights: snap?.weights ?? [],
    skips: snap?.skips ?? [],
  }
  let serverTime = snap?.server_time ?? ''
  let outbox: Op[] = (await get<Op[]>('outbox')) ?? []
  const listeners = new Set<() => void>()
  let cached: State | null = null

  const notify = () => {
    cached = null
    listeners.forEach((fn) => fn())
  }

  const store: Store = {
    state() {
      if (!cached) {
        const b = outbox.reduce(apply, base)
        cached = { plan: outbox.some(isPlanOp) ? outbox.reduce(applyPlan, plan) : plan, ...b }
      }
      return cached
    },
    subscribe(fn) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    async write(op) {
      outbox = [...outbox, op]
      notify()
      await set('outbox', outbox)
      opts.onWrite?.(store)
    },
    pending() {
      return outbox
    },
    async dropFirst(accepted) {
      const op = outbox[0]
      outbox = outbox.slice(1)
      const planOp = accepted && op !== undefined && isPlanOp(op)
      if (accepted && op) {
        if (planOp) plan = applyPlan(plan, op)
        else base = apply(base, op)
      }
      notify()
      // Cache first: if the app dies in between, the op is resent (idempotent) rather than lost.
      if (planOp) await set('plan', plan)
      else if (accepted && op) await set('snapshot', { ...base, server_time: serverTime })
      await set('outbox', outbox)
    },
    async replaceBase(newPlan, snapshot) {
      plan = mergePlan(newPlan, plan)
      base = {
        sessions: mergeNewer(snapshot.sessions, base.sessions, (x) => x.id),
        sets: mergeNewer(snapshot.sets, base.sets, (x) => x.id),
        weights: mergeNewer(snapshot.weights, base.weights, (x) => x.day),
        skips: mergeNewer(snapshot.skips ?? [], base.skips, (x) => x.day),
      }
      serverTime = snapshot.server_time
      await set('plan', plan)
      await set('snapshot', { ...base, server_time: serverTime })
      notify()
    },
  }
  return store
}
