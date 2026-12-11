import 'fake-indexeddb/auto'
import { clear } from 'idb-keyval'
import { beforeEach, expect, test, vi } from 'vitest'
import { createStore, type Op } from './store'
import { flush, pull } from './sync'
import { installFakeFetch, type FakeServer } from './helpers.test-util'
import { set } from '../domain/fixtures'

let server: FakeServer
beforeEach(async () => {
  await clear()
  server = installFakeFetch()
})

const setOp = (id: string): Op => ({ path: `/sets/${id}`, entity: 'set', body: set({ id }) })

test('flush is idempotent', async () => {
  const store = await createStore()
  await store.write(setOp('a'))
  await store.write(setOp('b'))
  server.failWith = 'network'
  expect(await flush(store, 't')).toBe('offline')
  server.failWith = null
  expect(await flush(store, 't')).toBe('ok')
  expect(await flush(store, 't')).toBe('ok')
  expect(server.puts).toEqual({ '/sets/a': 1, '/sets/b': 1 })
  expect(store.pending()).toHaveLength(0)
})

test('offline keeps ops', async () => {
  const store = await createStore()
  await store.write(setOp('a'))
  server.failWith = 'network'
  expect(await flush(store, 't')).toBe('offline')
  expect(store.pending()).toHaveLength(1)
  expect(store.state().sets).toHaveLength(1)
})

test('401 keeps ops and signals auth', async () => {
  const store = await createStore()
  await store.write(setOp('a'))
  await store.write(setOp('b'))
  server.failWith = 401
  expect(await flush(store, 't')).toBe('auth')
  expect(store.pending()).toHaveLength(2)
  expect(store.state().sets).toHaveLength(2)
})

test('422 drops only the bad op', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const store = await createStore()
  await store.write(setOp('bad'))
  await store.write(setOp('good'))
  const real = globalThis.fetch
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith('/sets/bad')) {
      return new Response(JSON.stringify({ status: 'error', detail: 'inválido' }), { status: 422 })
    }
    return real(input, init)
  }) as typeof fetch
  expect(await flush(store, 't')).toBe('ok')
  expect(store.pending()).toHaveLength(0)
  expect(server.puts).toEqual({ '/sets/good': 1 })
  expect(warn).toHaveBeenCalled()
  warn.mockRestore()
})

test('flush strips id from the wire body', async () => {
  const store = await createStore()
  await store.write(setOp('a'))
  await flush(store, 't')
  expect(server.rows.get('/sets/a')).not.toHaveProperty('id')
  expect(server.rows.get('/sets/a')).toHaveProperty('weight_kg')
})

test('pull keeps pending ops applied over the snapshot', async () => {
  const store = await createStore()
  await store.write(setOp('local'))
  await pull(store, 't')
  expect(store.state().plan).toEqual({ workouts: [], exercises: [] })
  expect(store.state().sets.map((s) => s.id)).toEqual(['local'])
  expect(store.pending()).toHaveLength(1)
})

test('accepted op stays visible when the pull after the flush fails', async () => {
  const store = await createStore()
  await store.write(setOp('a'))
  expect(await flush(store, 't')).toBe('ok')
  server.failWith = 'network'
  await expect(pull(store, 't')).rejects.toThrow(TypeError)
  expect(store.pending()).toHaveLength(0)
  expect(store.state().sets.map((s) => s.id)).toEqual(['a'])
  const reopened = await createStore()
  expect(reopened.state().sets.map((s) => s.id)).toEqual(['a'])
})

test('a snapshot taken before an accepted write does not hide it', async () => {
  const store = await createStore()
  await store.write(setOp('a'))
  expect(await flush(store, 't')).toBe('ok')
  // The fake server's snapshot never contains the set, like one fetched just before the PUT landed.
  await pull(store, 't')
  expect(store.state().sets.map((s) => s.id)).toEqual(['a'])
})
