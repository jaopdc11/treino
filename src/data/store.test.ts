import 'fake-indexeddb/auto'
import { clear } from 'idb-keyval'
import { beforeEach, expect, test } from 'vitest'
import { createStore, type Op } from './store'
import { session, set } from '../domain/fixtures'

beforeEach(async () => {
  await clear()
})

const setOp = (id: string): Op => ({
  path: `/sets/${id}`,
  entity: 'set',
  body: set({ id, session_id: 's1' }),
})

test('write shows immediately in state', async () => {
  const store = await createStore()
  await store.write({ path: '/sessions/s1', entity: 'session', body: session() })
  await store.write(setOp('a'))
  expect(store.state().sessions).toHaveLength(1)
  expect(store.state().sets.map((s) => s.id)).toEqual(['a'])
})

test('write notifies subscribers and unsubscribe stops it', async () => {
  const store = await createStore()
  let n = 0
  const off = store.subscribe(() => n++)
  await store.write(setOp('a'))
  off()
  await store.write(setOp('b'))
  expect(n).toBe(1)
})

test('outbox survives a new store instance', async () => {
  const first = await createStore()
  await first.write(setOp('a'))
  const second = await createStore()
  expect(second.pending()).toHaveLength(1)
  expect(second.state().sets.map((s) => s.id)).toEqual(['a'])
})

test('writing the same id twice keeps one row in state', async () => {
  const store = await createStore()
  await store.write(setOp('a'))
  await store.write(setOp('a'))
  expect(store.state().sets).toHaveLength(1)
})

test('onWrite is called after each write', async () => {
  let calls = 0
  const store = await createStore({ onWrite: () => void calls++ })
  await store.write(setOp('a'))
  expect(calls).toBe(1)
})
