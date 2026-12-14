import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { applyPlan, type Op, type State, type Store } from '../data/store'
import { ex, plan as basePlan, T, we } from '../domain/fixtures'
import type { Plan } from '../domain/types'
import WorkoutPicker from '../screens/WorkoutPicker'

function makeStore(p: Plan): { store: Store; writes: Op[] } {
  const writes: Op[] = []
  let state: State = { plan: p, sessions: [], sets: [], weights: [], skips: [] }
  const subs = new Set<() => void>()
  const store: Store = {
    state: () => state,
    subscribe: (f) => (subs.add(f), () => subs.delete(f)),
    async write(op) {
      writes.push(op)
      state = { ...state, plan: applyPlan(state.plan, op) }
      subs.forEach((f) => f())
    },
    pending: () => [],
    dropFirst: async () => {},
    replaceBase: async () => {},
  }
  return { store, writes }
}

function setup() {
  const p: Plan = {
    ...basePlan(),
    exercises: [ex({ id: 'pull_up', name: 'Barra fixa', bodyweight: true }), ex({ id: 'row', name: 'Remada' }), ex({ id: 'curl', name: 'Rosca' })],
    workouts: [
      {
        id: 'pull',
        name: 'Puxar',
        weekday: 2,
        updated_at: T,
        exercises: [
          we({ position: 1, exercise_id: 'row', full_sets: 3, note: 'Pegada neutra' }),
          we({ position: 2, exercise_id: 'pull_up', full_sets: 3 }),
          we({ position: 3, exercise_id: 'curl', full_sets: 2 }),
        ],
      },
    ],
  }
  const s = makeStore(p)
  render(<WorkoutPicker store={s.store} plan={p} today="2026-12-14" week={6} onStart={() => {}} />)
  fireEvent.click(screen.getByLabelText('Ver treino: Puxar'))
  fireEvent.click(screen.getByRole('button', { name: /Editar/ }))
  return s
}

test('reorders, changes sets and removes, then saves the renumbered list once', async () => {
  const { writes } = setup()
  const save = screen.getByRole('button', { name: /Salvar treino/ })
  expect(save).toBeDisabled()

  fireEvent.click(screen.getByLabelText('Subir Barra fixa'))
  fireEvent.click(screen.getByLabelText('Aumentar séries de Barra fixa'))
  fireEvent.click(screen.getAllByRole('button', { name: /Remover/ })[2])
  fireEvent.click(save)
  await screen.findByRole('button', { name: /Começar treino/ })

  expect(writes).toHaveLength(1)
  const op = writes[0]
  expect(op.entity === 'workout' && op.path).toBe('/workouts/pull/exercises')
  expect(op.entity === 'workout' && op.body.exercises.map((x) => [x.position, x.exercise_id, x.full_sets, x.note])).toEqual([
    [1, 'pull_up', 4, null],
    [2, 'row', 3, 'Pegada neutra'],
  ])
})

test('cancelling writes nothing', () => {
  const { writes } = setup()
  fireEvent.click(screen.getByLabelText('Aumentar séries de Remada'))
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  expect(writes).toHaveLength(0)
  expect(screen.getByRole('button', { name: /Começar treino/ })).toBeInTheDocument()
})
