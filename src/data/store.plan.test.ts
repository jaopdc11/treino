import 'fake-indexeddb/auto'
import { clear, get } from 'idb-keyval'
import { beforeEach, expect, test } from 'vitest'
import { ex, plan as basePlan, T, we } from '../domain/fixtures'
import type { Plan, Skip } from '../domain/types'
import type { Snapshot } from './api'
import { installFakeFetch } from './helpers.test-util'
import { createStore, mergePlan, type Op } from './store'
import { flush, wireBody } from './sync'

const LATER = '2026-12-14T10:00:00Z'
const EARLIER = '2026-12-01T10:00:00Z'

function seedPlan(): Plan {
  const p = basePlan()
  return {
    exercises: [ex({ id: 'leg_press', name: 'Leg press' }), ex({ id: 'bulgarian_split_squat', name: 'Búlgaro' })],
    workouts: p.workouts.map((w) => (w.id === 'legs_a' ? { ...w, exercises: [we({ exercise_id: 'bulgarian_split_squat' })] } : w)),
  }
}
const snap = (p: Partial<Snapshot> = {}): Snapshot => ({ sessions: [], sets: [], weights: [], skips: [], server_time: T, ...p })

const exOp = (id: string, p = {}): Op => {
  const body = ex({ id, name: 'Abdominal oblíquo', custom: true, updated_at: LATER, ...p })
  return { path: `/exercises/${id}`, entity: 'exercise', body }
}
const wOp = (exercises = [we({ exercise_id: 'leg_press' })], updated_at = LATER): Op => ({
  path: '/workouts/legs_a/exercises',
  entity: 'workout',
  body: { id: 'legs_a', exercises, updated_at },
})

async function storeWithPlan() {
  const store = await createStore()
  await store.replaceBase(seedPlan(), snap())
  return store
}

beforeEach(async () => {
  await clear()
  installFakeFetch()
})

test('exercise and workout ops apply optimistically on top of the plan', async () => {
  const store = await storeWithPlan()
  await store.write(exOp('c_abcdefghij'))
  await store.write(exOp('leg_press', { name: 'Leg press 45°', custom: false }))
  await store.write(wOp())
  const p = store.state().plan!
  expect(p.exercises.map((e) => e.name)).toEqual(['Leg press 45°', 'Búlgaro', 'Abdominal oblíquo'])
  const legs = p.workouts.find((w) => w.id === 'legs_a')!
  expect(legs.exercises.map((x) => x.exercise_id)).toEqual(['leg_press'])
  expect(legs.updated_at).toBe(LATER)
})

test('accepted plan ops fold into the cached plan and survive a restart', async () => {
  const store = await storeWithPlan()
  await store.write(exOp('c_abcdefghij'))
  await store.write(wOp())
  expect(await flush(store, 't')).toBe('ok')
  expect(store.pending()).toHaveLength(0)
  expect(store.state().plan!.exercises.some((e) => e.id === 'c_abcdefghij')).toBe(true)
  const cached = await get<Plan>('plan')
  expect(cached!.exercises.some((e) => e.id === 'c_abcdefghij')).toBe(true)
  const reopened = await createStore()
  expect(reopened.state().plan!.workouts.find((w) => w.id === 'legs_a')!.exercises[0].exercise_id).toBe('leg_press')
})

test('replaceBase keeps newer local plan rows, server wins otherwise', async () => {
  const store = await storeWithPlan()
  await store.write(exOp('c_abcdefghij'))
  await store.write(wOp())
  await flush(store, 't')
  // A server plan fetched before those writes landed.
  const server = seedPlan()
  server.exercises = server.exercises.map((e) => ({ ...e, updated_at: EARLIER }))
  server.workouts = server.workouts.map((w) => ({ ...w, updated_at: EARLIER }))
  await store.replaceBase(server, snap())
  const p = store.state().plan!
  expect(p.exercises.some((e) => e.id === 'c_abcdefghij')).toBe(true)
  expect(p.workouts.find((w) => w.id === 'legs_a')!.exercises[0].exercise_id).toBe('leg_press')
  // A newer server row replaces the local one.
  const newer = seedPlan()
  newer.workouts = newer.workouts.map((w) => ({ ...w, updated_at: '2026-12-20T00:00:00Z' }))
  newer.exercises.push(ex({ id: 'c_abcdefghij', name: 'Oblíquo no solo', updated_at: '2026-12-20T00:00:00Z' }))
  await store.replaceBase(newer, snap())
  expect(store.state().plan!.workouts.find((w) => w.id === 'legs_a')!.exercises[0].exercise_id).toBe('bulgarian_split_squat')
  expect(store.state().plan!.exercises.find((e) => e.id === 'c_abcdefghij')!.name).toBe('Oblíquo no solo')
})

test('mergePlan: workouts come from the server only; missing timestamps never win', () => {
  const server = seedPlan()
  const local = { ...seedPlan(), workouts: [...seedPlan().workouts, { id: 'gone', name: 'x', weekday: null, exercises: [], updated_at: LATER }] }
  expect(mergePlan(server, local).workouts.map((w) => w.id)).not.toContain('gone')
  const noTs = { ...seedPlan(), workouts: seedPlan().workouts.map((w) => ({ ...w, exercises: [], updated_at: '' })) }
  expect(mergePlan(server, noTs).workouts.find((w) => w.id === 'legs_a')!.exercises).toHaveLength(1)
  expect(mergePlan(server, null)).toBe(server)
})

test('plan ops wait in the FIFO outbox while offline', async () => {
  const store = await storeWithPlan()
  const srv = installFakeFetch()
  srv.failWith = 'network'
  await store.write(exOp('c_abcdefghij'))
  await store.write(wOp())
  expect(await flush(store, 't')).toBe('offline')
  expect(store.pending().map((o) => o.entity)).toEqual(['exercise', 'workout'])
  srv.failWith = null
  srv.calls.length = 0
  expect(await flush(store, 't')).toBe('ok')
  expect(srv.calls.filter((c) => c.startsWith('PUT'))).toEqual(['PUT /exercises/c_abcdefghij', 'PUT /workouts/legs_a/exercises'])
  expect(srv.rows.get('/workouts/legs_a/exercises')).toEqual({ exercises: [we({ exercise_id: 'leg_press' })], updated_at: LATER })
})

test('a rejected plan op is dropped without touching the plan', async () => {
  const store = await storeWithPlan()
  const srv = installFakeFetch()
  srv.failWith = 422
  const warn = console.warn
  console.warn = () => {}
  await store.write(exOp('c_abcdefghij'))
  expect(await flush(store, 't')).toBe('ok')
  console.warn = warn
  expect(store.state().plan!.exercises.some((e) => e.id === 'c_abcdefghij')).toBe(false)
})

test('exercise wire body follows the contract (no id, no custom)', () => {
  const body = wireBody(exOp('c_abcdefghij')) as Record<string, unknown>
  expect(Object.keys(body).sort()).toEqual(
    ['bodyweight', 'kind', 'load_step_kg', 'muscles', 'name', 'rest_seconds', 'substitute_id', 'unilateral', 'updated_at'].sort(),
  )
})

test('skips upsert by day, merge by updated_at and leave the day out of the wire body', async () => {
  const store = await storeWithPlan()
  const s: Skip = { day: '2026-12-15', reason: 'Viagem', updated_at: LATER, deleted: false }
  const op: Op = { path: '/skips/2026-12-15', entity: 'skip', body: s }
  await store.write(op)
  await store.write({ ...op, body: { ...s, deleted: true, updated_at: '2026-12-14T11:00:00Z' } })
  expect(store.state().skips).toEqual([{ ...s, deleted: true, updated_at: '2026-12-14T11:00:00Z' }])
  expect(wireBody(op)).toEqual({ reason: 'Viagem', updated_at: LATER, deleted: false })
  await flush(store, 't')
  await store.replaceBase(seedPlan(), snap({ skips: [{ ...s, updated_at: EARLIER }] }))
  expect(store.state().skips[0].deleted).toBe(true)
})
