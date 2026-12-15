import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ex } from '../domain/fixtures'
import ExerciseList from './ExerciseList'

const video = { youtube_id: 'OuG1smZTsQQ', start: null, end: null, vertical: false }
const list = [
  ex({ id: 'lateral_raise', name: 'Elevação lateral', video, muscles: [{ muscle: 'side_delts', weight: 1 }] }),
  ex({ id: 'mine', name: 'Criado por mim', custom: true, muscles: [{ muscle: 'side_delts', weight: 1 }] }),
]

describe('ExerciseList execution videos', () => {
  it('opens the clip under the row from the play button without picking the exercise', () => {
    const onPick = vi.fn()
    render(<ExerciseList exercises={list} query="" onPick={onPick} videos />)
    fireEvent.click(screen.getByRole('button', { name: 'Ver execução de Elevação lateral' }))
    expect(screen.getByLabelText('Execução de Elevação lateral')).toBeTruthy()
    expect(onPick).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar execução de Elevação lateral' }))
    expect(screen.queryByLabelText('Execução de Elevação lateral')).toBeNull()
  })

  it('has no play button for exercises without a video, nor when videos are off', () => {
    const { unmount } = render(<ExerciseList exercises={list} query="" onPick={() => {}} videos />)
    expect(screen.queryByRole('button', { name: /execução de Criado por mim/ })).toBeNull()
    unmount()
    render(<ExerciseList exercises={list} query="" onPick={() => {}} />)
    expect(screen.queryByRole('button', { name: /Ver execução/ })).toBeNull()
  })
})
