import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Op, State, Store } from '../data/store'
import { plan, session, set, T } from '../domain/fixtures'
import type { Skip } from '../domain/types'
import Home from './Home'

// Week of Mon 2026-12-14; Tue 15 and Thu 17 are training days, Wed 16 is a rest day.
function mk(init: Partial<State>) {
  const writes: Op[] = []
  let state = { plan: plan(), sessions: [], sets: [], weights: [], skips: [], ...init } as State
  const subs = new Set<() => void>()
  const store: Store = {
    state: () => state,
    subscribe: (f) => (subs.add(f), () => subs.delete(f)),
    async write(op) {
      writes.push(op)
      if (op.entity === 'skip') {
        const b = op.body
        state = { ...state, skips: [...state.skips.filter((s) => s.day !== b.day), b] }
      }
      subs.forEach((f) => f())
    },
    pending: () => [],
    dropFirst: async () => {},
    replaceBase: async () => {},
  }
  return { store, writes }
}
const skip = (day: string, p: Partial<Skip> = {}): Skip => ({ day, reason: 'Viagem a trabalho', updated_at: T, deleted: false, ...p })
const show = (store: Store, today: string) =>
  render(<Home store={store} today={today} onStart={() => {}} onWeight={() => {}} onPick={() => {}} />)

test('a training day offers the skip with the free skips left', () => {
  const { store } = mk({})
  show(store, '2026-12-15')
  expect(screen.getByText('Pular o treino de hoje')).toBeInTheDocument()
  expect(screen.getByText('Restam 2 pulos sem penalidade nesta semana')).toBeInTheDocument()
})

test('no skip action on a rest day or after training today', () => {
  const { store } = mk({})
  show(store, '2026-12-16')
  expect(screen.queryByText('Pular o treino de hoje')).not.toBeInTheDocument()
  const trained = mk({
    sessions: [session({ id: 'a', started_at: '2026-12-15T15:00:00Z', finished_at: '2026-12-15T16:00:00Z' })],
    sets: [set({ session_id: 'a' })],
  })
  show(trained.store, '2026-12-15')
  expect(screen.queryByText('Pular o treino de hoje')).not.toBeInTheDocument()
})

test('the justification is required (at least 3 characters after trimming)', async () => {
  const { store, writes } = mk({})
  show(store, '2026-12-15')
  fireEvent.click(screen.getByText('Pular o treino de hoje'))
  const form = screen.getByRole('form', { name: 'Pular o treino de hoje' })
  expect(within(form).getByText(/Quarta-feira passa a ser dia de treino/)).toBeInTheDocument()
  fireEvent.click(within(form).getByText('Confirmar'))
  expect(screen.getByText('Informe a justificativa (mínimo de 3 caracteres).')).toBeInTheDocument()
  fireEvent.change(within(form).getByLabelText('Justificativa'), { target: { value: '  ab  ' } })
  fireEvent.click(within(form).getByText('Confirmar'))
  expect(writes).toHaveLength(0)
  fireEvent.change(within(form).getByLabelText('Justificativa'), { target: { value: '  Gripe forte  ' } })
  fireEvent.click(within(form).getByText('Confirmar'))
  await waitFor(() => expect(writes).toHaveLength(1))
  expect(writes[0]).toMatchObject({ path: '/skips/2026-12-15', entity: 'skip', body: { day: '2026-12-15', reason: 'Gripe forte', deleted: false } })
  expect(await screen.findByText('Treino de hoje pulado')).toBeInTheDocument()
  expect(screen.getByText('Gripe forte')).toBeInTheDocument()
})

test('Cancelar closes the form without writing', () => {
  const { store, writes } = mk({})
  show(store, '2026-12-15')
  fireEvent.click(screen.getByText('Pular o treino de hoje'))
  fireEvent.click(screen.getByText('Cancelar'))
  expect(screen.queryByLabelText('Justificativa')).not.toBeInTheDocument()
  expect(writes).toHaveLength(0)
})

test('a skipped day shows the justification and Desfazer writes deleted', async () => {
  const { store, writes } = mk({ skips: [skip('2026-12-15')] })
  show(store, '2026-12-15')
  expect(screen.getByText('Treino de hoje pulado')).toBeInTheDocument()
  expect(screen.getByText('Viagem a trabalho')).toBeInTheDocument()
  expect(screen.getByLabelText('T pulado com justificativa')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Desfazer'))
  await waitFor(() => expect(writes).toHaveLength(1))
  expect(writes[0].body).toMatchObject({ day: '2026-12-15', deleted: true })
  expect(await screen.findByText('Pular o treino de hoje')).toBeInTheDocument()
})

test('the third skip of the week warns about the penalty before confirming', () => {
  const { store } = mk({ skips: [skip('2026-12-14'), skip('2026-12-15')] })
  show(store, '2026-12-17')
  expect(screen.getByText('Não restam pulos sem penalidade nesta semana')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Pular o treino de hoje'))
  expect(screen.getByText('Este pulo custará 50 XP e 1 dia da sequência.')).toBeInTheDocument()
})

test('no penalty warning while free skips remain', () => {
  const { store } = mk({ skips: [skip('2026-12-14')] })
  show(store, '2026-12-15')
  expect(screen.getByText('Resta 1 pulo sem penalidade nesta semana')).toBeInTheDocument()
  fireEvent.click(screen.getByText('Pular o treino de hoje'))
  expect(screen.queryByText(/custará/)).not.toBeInTheDocument()
})

test('on the compensation day the skipped day workout is suggested and can be skipped too', () => {
  const { store } = mk({ skips: [skip('2026-12-15')] })
  show(store, '2026-12-16')
  expect(screen.getByLabelText('Começar: pull')).toBeInTheDocument()
  expect(screen.getByText(/reposição de terça-feira/)).toBeInTheDocument()
  expect(screen.getByText('Pular o treino de hoje')).toBeInTheDocument()
})
