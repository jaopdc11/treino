import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { Op, State, Store } from '../data/store'
import { plan } from '../domain/fixtures'
import { THEME_INFO } from '../theme'

vi.mock('../native/widget', () => ({ updateWidget: vi.fn(async () => {}) }))
vi.mock('@capacitor/preferences', () => ({
  Preferences: { get: async () => ({ value: null }), set: async () => {}, remove: async () => {} },
}))
vi.mock('../native/auth', () => ({ clearToken: async () => {} }))

import Profile from './Profile'
import WeightEntry from './WeightEntry'

function mk(): { store: Store; writes: Op[] } {
  const writes: Op[] = []
  const s: State = { plan: plan(), sessions: [], sets: [], weights: [], skips: [] }
  return {
    writes,
    store: {
      state: () => s,
      subscribe: () => () => {},
      write: async (op) => void writes.push(op),
      pending: () => [],
      dropFirst: async () => {},
      replaceBase: async () => {},
    },
  }
}

test('weight entry accepts "70,4" and writes day', async () => {
  const { store, writes } = mk()
  render(<WeightEntry store={store} today="2026-12-12" onDone={() => {}} />)
  fireEvent.change(screen.getByLabelText('Peso em quilogramas'), { target: { value: '70,4' } })
  fireEvent.click(screen.getByText('Salvar peso'))
  await waitFor(() => expect(writes).toHaveLength(1))
  expect(writes[0].path).toBe('/weights/2026-12-12')
  expect((writes[0].body as { kg: number }).kg).toBe(70.4)
})

test('weight the API would reject (outside 30–250 kg) is blocked instead of silently dropped', () => {
  const { store, writes } = mk()
  render(<WeightEntry store={store} today="2026-12-12" onDone={() => {}} />)
  for (const v of ['25', '300']) {
    fireEvent.change(screen.getByLabelText('Peso em quilogramas'), { target: { value: v } })
    fireEvent.click(screen.getByText('Salvar peso'))
    expect(screen.getByText('Informe um peso válido.')).toBeInTheDocument()
  }
  expect(writes).toHaveLength(0)
})

test('locked theme cannot be selected', async () => {
  const { store } = mk()
  render(<Profile store={store} today="2026-12-12" onLogout={() => {}} onSources={() => {}} />)
  const btn = screen.getByText(THEME_INFO.ametista.label).closest('button')!
  expect(btn).toBeDisabled()
  expect(screen.getByText('Nível 8')).toBeInTheDocument()
})
