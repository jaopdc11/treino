import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { applyPlan, type Op, type State, type Store } from '../data/store'
import { ex, plan as basePlan, session, set, T, we } from '../domain/fixtures'
import type { Plan } from '../domain/types'

const startRest = vi.fn()
vi.mock('../native/restTimer', () => ({
  startRest: (s: number) => startRest(s),
  extendRest: vi.fn(),
  cancelRest: vi.fn(async () => {}),
  restRemaining: () => null,
  subscribeRest: () => () => {},
}))

import Workout from './Workout'

function makeStore(init: Partial<State>): { store: Store; writes: Op[] } {
  const writes: Op[] = []
  let state = { plan: null, sessions: [], sets: [], weights: [], skips: [], ...init } as State
  const subs = new Set<() => void>()
  const store: Store = {
    state: () => state,
    subscribe: (f) => (subs.add(f), () => subs.delete(f)),
    async write(op) {
      writes.push(op)
      const b = op.body as never
      if (op.entity === 'exercise' || op.entity === 'workout') {
        state = { ...state, plan: applyPlan(state.plan, op) }
      } else if (op.entity === 'session') {
        state = { ...state, sessions: state.sessions.map((s) => (s.id === (b as { id: string }).id ? (b as never) : s)) }
      } else if (op.entity === 'set') {
        const id = (b as { id: string }).id
        const has = state.sets.some((s) => s.id === id)
        state = { ...state, sets: has ? state.sets.map((s) => (s.id === id ? (b as never) : s)) : [...state.sets, b] }
      }
      subs.forEach((f) => f())
    },
    pending: () => [],
    dropFirst: async () => {},
    replaceBase: async () => {},
  }
  return { store, writes }
}

function setup(sets = [] as State['sets'], onDiscard = () => {}) {
  const p: Plan = {
    ...basePlan(),
    exercises: [ex({ id: 'ex1', name: 'Supino', kind: 'compound', rest_seconds: 150 })],
    workouts: [{ id: 'push', name: 'Empurrar', weekday: 1, exercises: [we({ full_sets: 4, rep_min: 8, rep_max: 12 })], updated_at: T }],
  }
  const sessions = [
    session({ id: 'old', workout_id: 'push', started_at: '2026-12-01T12:00:00Z' }),
    session({ id: 'cur', workout_id: 'push', finished_at: null, started_at: '2026-12-02T12:00:00Z' }),
  ]
  const r = makeStore({ plan: p, sessions, sets })
  render(<Workout store={r.store} sessionId="cur" today="2026-12-02" onSource={() => {}} onDone={() => {}} onDiscard={onDiscard} />)
  return r
}

beforeEach(() => startRest.mockReset())

test('shows last performance', () => {
  setup([
    set({ id: 'a', session_id: 'old', position: 1, weight_kg: 40, reps: 12 }),
    set({ id: 'b', session_id: 'old', position: 2, weight_kg: 40, reps: 11 }),
  ])
  expect(screen.getByText('Última vez: 40 kg × 12, 40 kg × 11')).toBeInTheDocument()
})

test('week 1 shows 2 sets for a 4-set exercise', () => {
  setup()
  expect(screen.getAllByText('Salvar série')).toHaveLength(2)
  expect(screen.getByText(/2 séries de 8–12/)).toBeInTheDocument()
})

test('saving a set writes and starts rest with exercise rest_seconds', async () => {
  const { writes } = setup()
  fireEvent.change(screen.getByLabelText('Carga da série 1'), { target: { value: '22,5' } })
  fireEvent.change(screen.getByLabelText('Repetições da série 1'), { target: { value: '10' } })
  fireEvent.click(screen.getAllByText('Salvar série')[0])
  await waitFor(() => expect(writes.some((w) => w.entity === 'set')).toBe(true))
  expect((writes.find((w) => w.entity === 'set')!.body as { weight_kg: number }).weight_kg).toBe(22.5)
  await waitFor(() => expect(startRest).toHaveBeenCalledWith(150))
})

test('invalid kg blocks save with message', () => {
  const { writes } = setup()
  fireEvent.change(screen.getByLabelText('Carga da série 1'), { target: { value: 'abc' } })
  fireEvent.click(screen.getAllByText('Salvar série')[0])
  expect(screen.getByText('Informe uma carga válida.')).toBeInTheDocument()
  expect(writes).toHaveLength(0)
})

test('bodyweight exercise has no load field and saves 0 kg', async () => {
  const { store, writes } = makeStore({
    plan: {
      ...basePlan(),
      exercises: [ex({ id: 'push_up', name: 'Flexão', kind: 'compound', bodyweight: true })],
      workouts: [{ id: 'home', name: 'Flexões em casa', weekday: null, exercises: [we({ exercise_id: 'push_up', full_sets: 2 })], updated_at: T }],
    },
    sessions: [session({ id: 'cur', workout_id: 'home', finished_at: null, started_at: '2026-12-02T12:00:00Z' })],
  })
  render(<Workout store={store} sessionId="cur" today="2026-12-02" onSource={() => {}} onDone={() => {}} onDiscard={() => {}} />)
  expect(screen.queryByLabelText('Carga da série 1')).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Repetições da série 1'), { target: { value: '15' } })
  fireEvent.click(screen.getAllByText('Salvar série')[0])
  await waitFor(() => expect(writes.some((w) => w.entity === 'set')).toBe(true))
  expect(writes[0].body).toMatchObject({ exercise_id: 'push_up', weight_kg: 0, reps: 15 })
  expect(await screen.findByText('repetições')).toBeInTheDocument()
})

test('Sobraram explains itself on tap', () => {
  setup()
  expect(screen.queryByText(/ainda conseguiria fazer/)).not.toBeInTheDocument()
  fireEvent.click(screen.getAllByLabelText('O que é Sobraram')[0])
  expect(screen.getByText(/ainda conseguiria fazer/)).toBeInTheDocument()
})

test('Voltar with no sets discards the session right away', async () => {
  const onDiscard = vi.fn()
  const { writes } = setup([], onDiscard)
  fireEvent.click(screen.getByText('Voltar'))
  await waitFor(() => expect(onDiscard).toHaveBeenCalled())
  expect(writes).toHaveLength(1)
  expect(writes[0].body).toMatchObject({ id: 'cur', deleted: true, finished_at: null })
})

test('Voltar with sets asks first, then deletes the sets and the session', async () => {
  const onDiscard = vi.fn()
  const { writes } = setup([set({ id: 's1', session_id: 'cur', position: 1 })], onDiscard)
  fireEvent.click(screen.getByText('Voltar'))
  expect(screen.getByText('Descartar este treino?')).toBeInTheDocument()
  expect(writes).toHaveLength(0)
  fireEvent.click(screen.getByText('Continuar treino'))
  expect(screen.queryByText('Descartar este treino?')).not.toBeInTheDocument()
  fireEvent.click(screen.getByText('Voltar'))
  fireEvent.click(screen.getByText('Descartar'))
  await waitFor(() => expect(onDiscard).toHaveBeenCalled())
  expect(writes.map((w) => [w.entity, (w.body as { deleted: boolean }).deleted])).toEqual([
    ['set', true],
    ['session', true],
  ])
})

test('finish sets finished_at', async () => {
  const { writes } = setup()
  fireEvent.click(screen.getByText('Finalizar treino'))
  await waitFor(() => expect(writes.some((w) => w.entity === 'session')).toBe(true))
  expect((writes[0].body as { finished_at: string | null }).finished_at).not.toBeNull()
})

test('a second set at the new best load is not another record', async () => {
  setup([set({ id: 'a', session_id: 'old', position: 1, weight_kg: 40, reps: 12, created_at: '2026-12-01T12:00:00Z' })])
  for (const pos of [1, 2]) {
    fireEvent.change(screen.getByLabelText(`Carga da série ${pos}`), { target: { value: '42,5' } })
    fireEvent.change(screen.getByLabelText(`Repetições da série ${pos}`), { target: { value: '10' } })
    fireEvent.click(screen.getAllByText('Salvar série')[0])
    if (pos === 1) expect(await screen.findByText('Novo recorde pessoal neste exercício.')).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 5))
  }
  await waitFor(() => expect(screen.queryByText('Novo recorde pessoal neste exercício.')).not.toBeInTheDocument())
})

test('finish keeps the finish view up through the parent', async () => {
  const { store } = makeStore({
    plan: { ...basePlan(), exercises: [ex({ id: 'ex1' })], workouts: [{ id: 'push', name: 'Empurrar', weekday: 1, exercises: [we()], updated_at: T }] },
    sessions: [session({ id: 'cur', workout_id: 'push', finished_at: null, started_at: '2026-12-02T12:00:00Z' })],
  })
  const onFinish = vi.fn()
  render(<Workout store={store} sessionId="cur" today="2026-12-02" onSource={() => {}} onFinish={onFinish} onDone={() => {}} onDiscard={() => {}} />)
  fireEvent.click(screen.getByText('Finalizar treino'))
  expect(onFinish).toHaveBeenCalled()
  expect(await screen.findByText('Treino concluído')).toBeInTheDocument()
})
