import { App } from '@capacitor/app'
import { Network } from '@capacitor/network'
import { ApiError, getPlan, getSnapshot, put } from './api'
import type { Op, Store } from './store'

export type FlushResult = 'ok' | 'offline' | 'auth'

/**
 * The API takes the id/day from the path, so the body carries only the remaining fields.
 * `custom` is decided by the server, so exercise bodies leave it out.
 */
export function wireBody(op: Op): unknown {
  const { id: _id, day: _day, ...rest } = op.body as unknown as Record<string, unknown>
  if (op.entity === 'exercise') delete rest.custom
  return rest
}

const running = new WeakMap<Store, Promise<FlushResult>>()

export function flush(store: Store, token: string): Promise<FlushResult> {
  const current = running.get(store)
  if (current) return current
  const p = run(store, token).finally(() => running.delete(store))
  running.set(store, p)
  return p
}

async function run(store: Store, token: string): Promise<FlushResult> {
  for (;;) {
    const op = store.pending()[0]
    if (!op) return 'ok'
    try {
      await put(token, op.path, wireBody(op))
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.status === 401) return 'auth'
        if (e.status === 422) {
          console.warn('Dropping rejected op', op.path, e.message)
          await store.dropFirst()
          continue
        }
        // 5xx, 429 and any other status: keep the op and retry later.
        return 'offline'
      }
      // TypeError from fetch (network down) or anything else non-HTTP.
      return 'offline'
    }
    await store.dropFirst(true)
  }
}

export async function pull(store: Store, token: string): Promise<void> {
  const [plan, snapshot] = await Promise.all([getPlan(token), getSnapshot(token)])
  await store.replaceBase(plan, snapshot)
}

/**
 * Flushes (then pulls) when the network comes back and when the app resumes.
 * Returns a function that removes the listeners.
 */
export function startSyncTriggers(
  store: Store,
  getToken: () => string | null,
  onAuth: () => void,
): () => void {
  const trigger = async () => {
    const token = getToken()
    if (!token) return
    const r = await flush(store, token)
    if (r === 'auth') return onAuth()
    if (r === 'ok') {
      try {
        await pull(store, token)
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) onAuth()
      }
    }
  }
  const handles = [
    Network.addListener('networkStatusChange', (s) => {
      if (s.connected) void trigger()
    }),
    App.addListener('resume', () => void trigger()),
  ]
  return () => handles.forEach((h) => void h.then((x) => x.remove()))
}
