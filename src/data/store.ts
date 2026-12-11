import { get, set } from 'idb-keyval'
import type { Plan, Session, SetEntry, Weight } from '../domain/types'
import type { Snapshot } from './api'

export interface Op {
  path: string
  body: Session | SetEntry | Weight
  entity: 'session' | 'set' | 'weight'
}

export interface State {
  plan: Plan | null
  sessions: Session[]
  sets: SetEntry[]
  weights: Weight[]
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
    const b = op.body as Session
    return { ...base, sessions: upsert(base.sessions, b, (x) => x.id === b.id) }
  }
  if (op.entity === 'set') {
    const b = op.body as SetEntry
    return { ...base, sets: upsert(base.sets, b, (x) => x.id === b.id) }
  }
  const b = op.body as Weight
  return { ...base, weights: upsert(base.weights, b, (x) => x.day === b.day) }
}

/** Server rows win unless the cached row is newer (an accepted write the snapshot was taken before). */
function mergeNewer<T extends { updated_at: string }>(server: T[], local: T[], key: (x: T) => string): T[] {
  const out = new Map(server.map((x) => [key(x), x]))
  for (const l of local) {
    const s = out.get(key(l))
    if (!s || Date.parse(l.updated_at) > Date.parse(s.updated_at)) out.set(key(l), l)
  }
  return [...out.values()]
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
        cached = { plan, ...b }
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
      if (accepted && op) base = apply(base, op)
      notify()
      // Cache first: if the app dies in between, the op is resent (idempotent) rather than lost.
      if (accepted && op) await set('snapshot', { ...base, server_time: serverTime })
      await set('outbox', outbox)
    },
    async replaceBase(newPlan, snapshot) {
      plan = newPlan
      base = {
        sessions: mergeNewer(snapshot.sessions, base.sessions, (x) => x.id),
        sets: mergeNewer(snapshot.sets, base.sets, (x) => x.id),
        weights: mergeNewer(snapshot.weights, base.weights, (x) => x.day),
      }
      serverTime = snapshot.server_time
      await set('plan', newPlan)
      await set('snapshot', { ...base, server_time: serverTime })
      notify()
    },
  }
  return store
}
