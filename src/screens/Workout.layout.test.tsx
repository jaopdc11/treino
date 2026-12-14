import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { applyPlan, type Op, type State, type Store } from '../data/store'
import { ex, plan as basePlan, session, set, T, we } from '../domain/fixtures'
import type { Plan, Session, SessionLayout } from '../domain/types'

vi.mock('../native/restTimer', () => ({
  startRest: vi.fn(),
  extendRest: vi.fn(),
  cancelRest: vi.fn(async () => {}),
  restRemaining: () => null,
  subscribeRest: () => () => {},
}))

import Workout from './Workout'

function makeStore(init: Partial<State>): { store: Store; writes: Op[]; get: () => State } {
  const writes: Op[] = []
  let state = { plan: null, sessions: [], sets: [], weights: [], skips: [], ...init } as State
  const subs = new Set<() => void>()
  const store: Store = {
    state: () => state,
    subscribe: (f) => (subs.add(f), () => subs.delete(f)),
    async write(op) {
      writes.push(op)
      if (op.entity === 'exercise' || op.entity === 'workout') state = { ...state, plan: applyPlan(state.plan, op) }
      else if (op.entity === 'session') state = { ...state, sessions: state.sessions.map((s) => (s.id === op.body.id ? op.body : s)) }
      else if (op.entity === 'set') {
        const b = op.body
        const has = state.sets.some((s) => s.id === b.id)
        state = { ...state, sets: has ? state.sets.map((s) => (s.id === b.id ? b : s)) : [...state.sets, b] }
      }
      subs.forEach((f) => f())
    },
    pending: () => [],
    dropFirst: async () => {},
    replaceBase: async () => {},
  }
  return { store, writes, get: () => state }
}

const chest = [{ muscle: 'chest', weight: 1 as const }]

function setup(layout: SessionLayout | null = null, sets: State['sets'] = []) {
  const p: Plan = {
    ...basePlan(),
    exercises: [
      ex({ id: 'ex1', name: 'Supino', kind: 'compound', substitute_id: 'ex3', muscles: chest }),
      ex({ id: 'ex2', name: 'Crucifixo', muscles: chest }),
      ex({ id: 'ex3', name: 'Supino na máquina', kind: 'compound', muscles: chest }),
      ex({ id: 'pull_up', name: 'Barra fixa', kind: 'compound', bodyweight: true, muscles: [{ muscle: 'lats', weight: 1 }] }),
      ex({ id: 'calf', name: 'Panturrilha unilateral', unilateral: true, muscles: [{ muscle: 'calves', weight: 1 }] }),
    ],
    workouts: [
      {
        id: 'push',
        name: 'Empurrar',
        weekday: 1,
        updated_at: T,
        exercises: [we({ position: 1, exercise_id: 'ex1', full_sets: 4 }), we({ position: 2, exercise_id: 'ex2', full_sets: 3 })],
      },
    ],
  }
  const sessions: Session[] = [
    session({ id: 'old', workout_id: 'push', started_at: '2026-12-01T12:00:00Z' }),
    session({ id: 'cur', workout_id: 'push', finished_at: null, started_at: '2026-12-02T12:00:00Z', layout }),
  ]
  const r = makeStore({ plan: p, sessions, sets })
  render(<Workout store={r.store} sessionId="cur" today="2026-12-02" onSource={() => {}} onDone={() => {}} onDiscard={() => {}} />)
  return r
}

const layoutOf = (r: ReturnType<typeof setup>) => r.get().sessions.find((s) => s.id === 'cur')!.layout
const lastWorkoutOp = (writes: Op[]) => writes.filter((w) => w.entity === 'workout').at(-1)!.body as { exercises: { position: number; exercise_id: string }[] }

test('Pular hoje collapses the card, leaves the counter and survives a reload', async () => {
  const r = setup()
  expect(screen.getByText('/4')).toBeInTheDocument()
  fireEvent.click(screen.getByLabelText('Opções de Crucifixo'))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Pular hoje' }))
  expect(await screen.findByText('Pulado hoje')).toBeInTheDocument()
  expect(screen.getByText('/2')).toBeInTheDocument()
  expect(layoutOf(r)).toEqual({ swaps: {}, skipped: [2], extras: [] })
  const w = r.writes.at(-1)!
  expect(w.path).toBe('/sessions/cur')
  fireEvent.click(screen.getByText('Desfazer'))
  await waitFor(() => expect(screen.queryByText('Pulado hoje')).not.toBeInTheDocument())
  expect(layoutOf(r)!.skipped).toEqual([])
})

test('a stored layout is applied on mount', () => {
  setup({ swaps: { '1': 'ex3' }, skipped: [2], extras: [{ exercise_id: 'pull_up', full_sets: 3, rep_min: 8, rep_max: 12 }] })
  expect(screen.getByText('Supino na máquina')).toBeInTheDocument()
  expect(screen.getByText('No lugar de Supino')).toBeInTheDocument()
  expect(screen.getByText('Pulado hoje')).toBeInTheDocument()
  expect(screen.getByText('Barra fixa')).toBeInTheDocument()
  expect(screen.getByText('Extra deste treino')).toBeInTheDocument()
  expect(screen.getByText('/5')).toBeInTheDocument()
})

test('quick Substituir writes a swap for today and Original clears it', async () => {
  const r = setup()
  fireEvent.click(screen.getByText('Substituir'))
  expect(await screen.findByText('Supino na máquina')).toBeInTheDocument()
  expect(layoutOf(r)!.swaps).toEqual({ '1': 'ex3' })
  fireEvent.click(screen.getByText('Original'))
  await waitFor(() => expect(layoutOf(r)!.swaps).toEqual({}))
})

test('Trocar exercício asks the scope: Somente hoje writes the session layout', async () => {
  const r = setup()
  fireEvent.click(screen.getByLabelText('Opções de Crucifixo'))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Trocar exercício' }))
  const dialog = screen.getByRole('dialog', { name: 'Trocar exercício' })
  // Suggestions put exercises with the same direct muscle first; ones already in the workout are left out.
  const sug = within(dialog).getByText('Sugeridos').parentElement!
  expect(within(sug).getByText('Supino na máquina')).toBeInTheDocument()
  expect(within(dialog).queryByText('Supino')).not.toBeInTheDocument()
  fireEvent.click(within(sug).getByText('Supino na máquina'))
  expect(screen.getByText('Trocar por Supino na máquina')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Somente hoje'))
  await waitFor(() => expect(layoutOf(r)!.swaps).toEqual({ '2': 'ex3' }))
  expect(r.writes.some((w) => w.entity === 'workout')).toBe(false)
})

test('Trocar exercício with Também no plano replaces the slot in the plan, keeping sets and reps', async () => {
  const r = setup()
  fireEvent.click(screen.getByLabelText('Opções de Crucifixo'))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Trocar exercício' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByText('Barra fixa'))
  fireEvent.click(screen.getByText('Também no plano'))
  await waitFor(() => expect(r.writes.some((w) => w.entity === 'workout')).toBe(true))
  const op = r.writes.find((w) => w.entity === 'workout')!
  expect(op.path).toBe('/workouts/push/exercises')
  expect((op.body as { exercises: unknown[] }).exercises).toEqual([
    we({ position: 1, exercise_id: 'ex1', full_sets: 4 }),
    we({ position: 2, exercise_id: 'pull_up', full_sets: 3 }),
  ])
  expect(await screen.findByText('Barra fixa')).toBeInTheDocument()
})

test('Remover do plano asks first, then renumbers the plan', async () => {
  const r = setup()
  fireEvent.click(screen.getByLabelText('Opções de Supino'))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Remover do plano' }))
  expect(screen.getByText('Remover Supino do plano?')).toBeInTheDocument()
  expect(r.writes).toHaveLength(0)
  fireEvent.click(screen.getByRole('button', { name: /^Remover$/ }))
  await waitFor(() => expect(r.writes.some((w) => w.entity === 'workout')).toBe(true))
  expect(lastWorkoutOp(r.writes).exercises.map((x) => [x.position, x.exercise_id])).toEqual([[1, 'ex2']])
  await waitFor(() => expect(screen.queryByText('Supino')).not.toBeInTheDocument())
})

test('removing an exercise with logged sets keeps it on screen as an extra', async () => {
  const r = setup(null, [set({ id: 'a', session_id: 'cur', exercise_id: 'ex1', position: 1 })])
  fireEvent.click(screen.getByLabelText('Opções de Supino'))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Remover do plano' }))
  fireEvent.click(screen.getByRole('button', { name: /^Remover$/ }))
  await waitFor(() => expect(layoutOf(r)?.extras).toEqual([{ exercise_id: 'ex1', full_sets: 2, rep_min: 8, rep_max: 12 }]))
  expect(screen.getByText('Supino')).toBeInTheDocument()
})

test('Adicionar exercício adds an extra card that counts, and can be added to the plan inline', async () => {
  const r = setup()
  fireEvent.click(screen.getByText('Adicionar exercício'))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Adicionar exercício' })).getByText('Barra fixa'))
  expect(await screen.findByText('Extra deste treino')).toBeInTheDocument()
  expect(screen.getByText(/3 séries de 8–12/)).toBeInTheDocument()
  expect(screen.getByText('/7')).toBeInTheDocument()
  expect(layoutOf(r)!.extras).toEqual([{ exercise_id: 'pull_up', full_sets: 3, rep_min: 8, rep_max: 12 }])
  fireEvent.click(screen.getByText('Adicionar também ao plano'))
  await waitFor(() => expect(r.writes.some((w) => w.entity === 'workout')).toBe(true))
  expect(lastWorkoutOp(r.writes).exercises.map((x) => [x.position, x.exercise_id])).toEqual([
    [1, 'ex1'],
    [2, 'ex2'],
    [3, 'pull_up'],
  ])
  await waitFor(() => expect(layoutOf(r)!.extras).toEqual([]))
  expect(screen.getByText('Barra fixa')).toBeInTheDocument()
})

test('Criar exercício from the picker saves a custom exercise and selects it', async () => {
  const r = setup()
  fireEvent.click(screen.getByText('Adicionar exercício'))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('Buscar exercício'), { target: { value: 'Abdominal oblíquo' } })
  expect(within(dialog).getByText('Nenhum exercício encontrado.')).toBeInTheDocument()
  fireEvent.click(within(dialog).getByText('Criar exercício'))
  expect(within(dialog).getByDisplayValue('Abdominal oblíquo')).toBeInTheDocument()
  fireEvent.click(within(dialog).getByRole('switch', { name: /Peso do corpo/ }))
  fireEvent.click(within(dialog).getByRole('switch', { name: /Um lado por vez/ }))
  fireEvent.click(within(dialog).getAllByRole('button', { name: 'Oblíquos' })[0])
  fireEvent.click(within(dialog).getByText('Salvar'))
  await waitFor(() => expect(r.writes.some((w) => w.entity === 'exercise')).toBe(true))
  const op = r.writes.find((w) => w.entity === 'exercise')!
  expect(op.path).toMatch(/^\/exercises\/c_[a-z0-9]{10}$/)
  expect(op.body).toMatchObject({ name: 'Abdominal oblíquo', kind: 'isolation', bodyweight: true, unilateral: true, custom: true, muscles: [{ muscle: 'obliques', weight: 1 }] })
  expect(await screen.findByText('Abdominal oblíquo')).toBeInTheDocument()
  expect(screen.getByText(/3 séries de 12–15 repetições por lado/)).toBeInTheDocument()
  expect(screen.getAllByText('reps por lado').length).toBeGreaterThan(0)
})

test('the create form requires a name', () => {
  setup()
  fireEvent.click(screen.getByText('Adicionar exercício'))
  fireEvent.click(screen.getByText('Criar exercício'))
  fireEvent.click(screen.getByText('Salvar'))
  expect(screen.getByText('Informe o nome do exercício.')).toBeInTheDocument()
})

test('unilateral saved sets read "por lado"', () => {
  const p = setup({ swaps: {}, skipped: [], extras: [{ exercise_id: 'calf', full_sets: 3, rep_min: 12, rep_max: 15 }] }, [
    set({ id: 'c1', session_id: 'cur', exercise_id: 'calf', position: 1, weight_kg: 20, reps: 15 }),
  ])
  expect(p).toBeTruthy()
  expect(screen.getByText('por lado')).toBeInTheDocument()
})

test('Finalizar treino warns about filled but unsaved sets', async () => {
  const r = setup()
  fireEvent.change(screen.getAllByLabelText('Repetições da série 1')[0], { target: { value: '10' } })
  fireEvent.change(screen.getAllByLabelText('Repetições da série 2')[0], { target: { value: '9' } })
  fireEvent.click(screen.getByText('Finalizar treino'))
  expect(screen.getByText('Há 2 série(s) preenchida(s) e não salva(s).')).toBeInTheDocument()
  expect(r.writes).toHaveLength(0)
  fireEvent.click(screen.getByText('Voltar ao treino'))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  fireEvent.click(screen.getByText('Finalizar treino'))
  fireEvent.click(screen.getByText('Finalizar assim mesmo'))
  expect(await screen.findByText('Treino concluído')).toBeInTheDocument()
})

test('a saved set is no longer counted as unsaved', async () => {
  const r = setup()
  fireEvent.change(screen.getAllByLabelText('Carga da série 1')[0], { target: { value: '40' } })
  fireEvent.change(screen.getAllByLabelText('Repetições da série 1')[0], { target: { value: '10' } })
  fireEvent.click(screen.getAllByText('Salvar série')[0])
  await waitFor(() => expect(r.writes.some((w) => w.entity === 'set')).toBe(true))
  fireEvent.click(screen.getByText('Finalizar treino'))
  expect(await screen.findByText('Treino concluído')).toBeInTheDocument()
})

test('Sobraram goes up to 10', () => {
  setup()
  const up = screen.getAllByLabelText('Aumentar')[0]
  for (let i = 0; i < 12; i++) fireEvent.click(up)
  expect(screen.getAllByText('10')[0]).toBeInTheDocument()
  expect(up).toBeDisabled()
})
