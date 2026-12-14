import type { Exercise, Plan, Session, SetEntry, WorkoutExercise } from './types'

export const T = '2026-12-12T12:00:00Z'

export function ex(p: Partial<Exercise> = {}): Exercise {
  return {
    id: 'ex1',
    name: 'Exercício',
    kind: 'isolation',
    rest_seconds: 75,
    load_step_kg: 2.5,
    substitute_id: null,
    bodyweight: false,
    unilateral: false,
    custom: false,
    muscles: [],
    updated_at: T,
    ...p,
  }
}
export function we(p: Partial<WorkoutExercise> = {}): WorkoutExercise {
  return { position: 1, exercise_id: 'ex1', full_sets: 3, rep_min: 8, rep_max: 12, note: null, ...p }
}
export function set(p: Partial<SetEntry> = {}): SetEntry {
  return {
    id: Math.random().toString(36).slice(2),
    session_id: 's1',
    exercise_id: 'ex1',
    position: 1,
    weight_kg: 20,
    reps: 10,
    rir: 2,
    created_at: T,
    updated_at: T,
    deleted: false,
    ...p,
  }
}
export function session(p: Partial<Session> = {}): Session {
  return {
    id: 's1',
    workout_id: null,
    kind: 'gym',
    started_at: T,
    finished_at: T,
    updated_at: T,
    deleted: false,
    ...p,
  }
}
export function plan(): Plan {
  const w = (id: string, weekday: number | null) => ({ id, name: id, weekday, exercises: [], updated_at: T })
  return {
    exercises: [],
    workouts: [w('push', 1), w('pull', 2), w('legs_a', 4), w('upper', 5), w('legs_b', 6), w('home_push_ups', null)],
  }
}
