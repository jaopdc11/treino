import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App, { currentSession } from './App'
import { session } from './domain/fixtures'

test('shows login when there is no token', async () => {
  render(<App />)
  expect(await screen.findByText('Entrar')).toBeInTheDocument()
})

test('workout started 23:50 is resumed after midnight when the app was killed', () => {
  // Fri 23:50 in São Paulo, reopened Sat 00:10 with nothing pinned.
  const s = session({ id: 'late', started_at: '2026-12-12T02:50:00Z', finished_at: null })
  expect(currentSession([s], null, '2026-12-12', Date.parse('2026-12-12T03:10:00Z'))?.id).toBe('late')
})

test('a forgotten session from yesterday morning is not resumed', () => {
  const s = session({ id: 'old', started_at: '2026-12-11T10:00:00Z', finished_at: null })
  expect(currentSession([s], null, '2026-12-12', Date.parse('2026-12-12T12:00:00Z'))).toBeUndefined()
})

test('the just-finished session stays on screen so the finish view shows', () => {
  const s = session({ id: 'done', started_at: '2026-12-12T12:00:00Z', finished_at: '2026-12-12T13:00:00Z' })
  expect(currentSession([s], 'done', '2026-12-12', Date.parse('2026-12-12T13:00:01Z'))?.id).toBe('done')
  expect(currentSession([s], null, '2026-12-12', Date.parse('2026-12-12T13:00:01Z'))).toBeUndefined()
})
