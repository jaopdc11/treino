import { expect, test } from 'vitest'
import { ex, plan, session, set } from './fixtures'
import { historyEntries, sessionLog } from './history'

const workouts = plan().workouts

test('lists finished sessions and skips newest first, without deleted or empty unfinished ones', () => {
  const sessions = [
    session({ id: 'a', workout_id: 'push', started_at: '2026-12-10T10:00:00Z', finished_at: '2026-12-10T11:00:00Z' }),
    session({ id: 'b', workout_id: 'pull', started_at: '2026-12-12T10:00:00Z', finished_at: null }),
    session({ id: 'c', workout_id: 'legs_a', started_at: '2026-12-13T10:00:00Z', finished_at: null }),
    session({ id: 'd', started_at: '2026-12-14T10:00:00Z', deleted: true }),
  ]
  const sets = [set({ session_id: 'b', weight_kg: 10, reps: 10 }), set({ session_id: 'a', weight_kg: 20, reps: 5 }), set({ session_id: 'a', deleted: true })]
  const skips = [{ day: '2026-12-11', reason: 'Viagem a trabalho', updated_at: '', deleted: false }]

  const h = historyEntries(sessions, sets, skips, workouts)
  expect(h.map((e) => (e.kind === 'skip' ? `skip ${e.day}` : e.session.id))).toEqual(['b', 'skip 2026-12-11', 'a'])
  const a = h[2]
  expect(a.kind === 'session' && [a.workoutName, a.sets, a.volume, a.minutes]).toEqual(['push', 1, 100, 60])
  const b = h[0]
  expect(b.kind === 'session' && b.minutes).toBeNull()
})

test('groups a session by exercise in the order they were started', () => {
  const exercises = [ex({ id: 'row', name: 'Remada' }), ex({ id: 'pull_up', name: 'Barra fixa', bodyweight: true })]
  const sets = [
    set({ exercise_id: 'pull_up', position: 1, created_at: '2026-12-12T10:00:00Z' }),
    set({ exercise_id: 'row', position: 1, created_at: '2026-12-12T10:10:00Z' }),
    set({ exercise_id: 'pull_up', position: 2, created_at: '2026-12-12T10:05:00Z' }),
    set({ exercise_id: 'row', position: 2, created_at: '2026-12-12T10:12:00Z', deleted: true }),
    set({ session_id: 'other', exercise_id: 'row' }),
  ]
  const log = sessionLog('s1', sets, exercises)
  expect(log.map((l) => [l.name, l.bodyweight, l.sets.map((s) => s.position)])).toEqual([
    ['Barra fixa', true, [1, 2]],
    ['Remada', false, [1]],
  ])
})
