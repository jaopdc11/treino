import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { buildWrapped } from '../../domain/wrapped/build'
import { state, workout } from '../../domain/wrapped/test-util'
import WrappedViewer from './WrappedViewer'

vi.mock('../../native/share', () => ({ shareCard: vi.fn(async () => {}) }))

const DEC = { kind: 'month', year: 2026, month: 12 } as const
const s = state(['2026-12-14', '2026-12-15', '2026-12-17'].map((d) => workout(d, [{ weight_kg: 50 }, { weight_kg: 55 }])))

function step() {
  return screen.getAllByRole('listitem').findIndex((li) => li.getAttribute('aria-current') === 'step')
}

test('opens on the first card with the period label', () => {
  render(<WrappedViewer state={s} period={DEC} today="2026-12-17" onClose={() => {}} />)
  expect(screen.getByRole('dialog', { name: 'Retrospectiva: Dezembro de 2026' })).toBeInTheDocument()
  expect(screen.getByText('Dezembro')).toBeInTheDocument()
  expect(step()).toBe(0)
})

test('tapping forward and back moves between cards', () => {
  render(<WrappedViewer state={s} period={DEC} today="2026-12-17" onClose={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: 'Próximo cartão' }))
  expect(step()).toBe(1)
  fireEvent.click(screen.getByRole('button', { name: 'Cartão anterior' }))
  expect(step()).toBe(0)
})

test('the skips card cannot be shared; the others can', () => {
  const at = buildWrapped(s, DEC, '2026-12-17').findIndex((c) => c.type === 'skips')
  expect(at).toBeGreaterThan(0)
  render(<WrappedViewer state={s} period={DEC} today="2026-12-17" onClose={() => {}} />)
  expect(screen.getByRole('button', { name: 'Compartilhar' })).toBeInTheDocument()
  for (let k = 0; k < at; k++) fireEvent.click(screen.getByRole('button', { name: 'Próximo cartão' }))
  expect(screen.getByText('Dias pulados')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Compartilhar' })).toBeNull()
})

test('close button calls onClose', () => {
  const onClose = vi.fn()
  render(<WrappedViewer state={s} period={DEC} today="2026-12-17" onClose={onClose} />)
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
  expect(onClose).toHaveBeenCalled()
})
