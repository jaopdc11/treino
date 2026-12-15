import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { T, ex, we } from '../domain/fixtures'
import type { Plan } from '../domain/types'
import WorkoutPicker from './WorkoutPicker'

const video = { youtube_id: 'sxA__DoLsgo', start: null, end: null, vertical: false }
const plan: Plan = {
  exercises: [ex({ id: 'preacher_curl', name: 'Rosca Scott', video }), ex({ id: 'mine', name: 'Criado por mim', custom: true })],
  workouts: [
    {
      id: 'pull',
      name: 'Puxar',
      weekday: 2,
      updated_at: T,
      exercises: [we({ position: 1, exercise_id: 'preacher_curl' }), we({ position: 2, exercise_id: 'mine' })],
    },
  ],
}

describe('WorkoutPreview execution videos', () => {
  it('opens the clip under the exercise when its name is tapped', () => {
    render(<WorkoutPicker plan={plan} today="2026-12-15" week={2} onStart={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /Puxar/ }))
    expect(screen.queryByLabelText('Execução de Rosca Scott')).toBeNull()
    const name = screen.getByRole('button', { name: /Rosca Scott/ })
    fireEvent.click(name)
    expect(screen.getByLabelText('Execução de Rosca Scott')).toBeTruthy()
    fireEvent.click(name)
    expect(screen.queryByLabelText('Execução de Rosca Scott')).toBeNull()
    expect(screen.queryByRole('button', { name: /Criado por mim/ })).toBeNull()
  })
})
