import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ex, we } from '../domain/fixtures'
import ExerciseCard from './ExerciseCard'

const video = { youtube_id: 'OuG1smZTsQQ', start: null, end: null, vertical: false }

describe('ExerciseCard execution video', () => {
  it('shows the clip only after tapping the name, and hides it on a second tap', () => {
    render(
      <ExerciseCard exercise={ex({ name: 'Elevação lateral', video })} we={we()} sets={3} last={[]}>
        <div />
      </ExerciseCard>,
    )
    expect(screen.queryByLabelText('Execução de Elevação lateral')).toBeNull()
    const name = screen.getByRole('button', { name: /Elevação lateral/ })
    fireEvent.click(name)
    expect(screen.getByLabelText('Execução de Elevação lateral')).toBeTruthy()
    expect(name.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(name)
    expect(screen.queryByLabelText('Execução de Elevação lateral')).toBeNull()
  })

  it('keeps the name as plain text when the exercise has no video', () => {
    render(
      <ExerciseCard exercise={ex({ name: 'Criado por mim' })} we={we()} sets={3} last={[]}>
        <div />
      </ExerciseCard>,
    )
    expect(screen.queryByRole('button', { name: /Criado por mim/ })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Criado por mim' })).toBeTruthy()
  })
})
