import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Store } from '../data/store'
import { plan, session, set } from '../domain/fixtures'
import type { State } from '../data/store'
import Home from './Home'

function store(state: Partial<State>): Store {
  const s: State = { plan: plan(), sessions: [], sets: [], weights: [], skips: [], ...state } as State
  return {
    state: () => s,
    subscribe: () => () => {},
    write: async () => {},
    pending: () => [],
    dropFirst: async () => {},
    replaceBase: async () => {},
  }
}

test('home shows streak count', () => {
  // Mon 2026-12-07 push done, Tue 2026-12-08 pull done, today Tue.
  const sessions = [
    session({ id: 'a', started_at: '2026-12-07T15:00:00Z', finished_at: '2026-12-07T16:00:00Z' }),
    session({ id: 'b', started_at: '2026-12-08T15:00:00Z', finished_at: '2026-12-08T16:00:00Z' }),
  ]
  const sets = [set({ session_id: 'a' }), set({ session_id: 'b' })]
  render(<Home store={store({ sessions, sets })} today="2026-12-08" onStart={() => {}} onWeight={() => {}} onPick={() => {}} />)
  const streak = within(screen.getByRole('region', { name: 'Sequência' }))
  expect(streak.getByText('2')).toBeInTheDocument()
  expect(streak.getByText('dias de sequência')).toBeInTheDocument()
})

test('home shows Descanso on Wednesday', () => {
  render(<Home store={store({})} today="2026-12-09" onStart={() => {}} onWeight={() => {}} onPick={() => {}} />)
  expect(screen.getByText('Descanso')).toBeInTheDocument()
})
