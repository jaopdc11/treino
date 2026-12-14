import { layoutOf } from '../domain/layout'
import type { Exercise, SessionLayout, WorkoutExercise } from '../domain/types'
import { nowIso } from './ids'
import type { Store } from './store'

/** Creates or updates an exercise (PUT /exercises/{id}). */
export function writeExercise(store: Store, ex: Exercise): Promise<void> {
  return store.write({ path: `/exercises/${ex.id}`, entity: 'exercise', body: ex })
}

/** Replaces a workout's exercise list in the plan (PUT /workouts/{id}/exercises). */
export function writeWorkoutList(store: Store, workoutId: string, exercises: WorkoutExercise[]): Promise<void> {
  return store.write({
    path: `/workouts/${workoutId}/exercises`,
    entity: 'workout',
    body: { id: workoutId, exercises, updated_at: nowIso() },
  })
}

/**
 * Updates the session's layout from its latest state (so quick successive edits build on each other)
 * and writes the session. Does nothing when the layout does not change.
 */
export async function writeLayout(store: Store, sessionId: string, update: (l: SessionLayout) => SessionLayout): Promise<void> {
  const session = store.state().sessions.find((s) => s.id === sessionId)
  if (!session) return
  const before = layoutOf(session)
  const after = update(before)
  if (JSON.stringify(after) === JSON.stringify(before)) return
  await store.write({
    path: `/sessions/${session.id}`,
    entity: 'session',
    body: { ...session, layout: after, updated_at: nowIso() },
  })
}
