export type Kind = 'compound' | 'isolation'

export interface Exercise {
  id: string
  name: string
  kind: Kind
  rest_seconds: number
  load_step_kg: number
  substitute_id: string | null
  /** Bodyweight exercise: sets carry reps only and weight_kg is stored as 0. */
  bodyweight: boolean
  muscles: { muscle: string; weight: 0.5 | 1 }[]
}

export interface WorkoutExercise {
  position: number
  exercise_id: string
  full_sets: number
  rep_min: number
  rep_max: number
  note: string | null
}

export interface Workout {
  id: string
  name: string
  weekday: number | null
  exercises: WorkoutExercise[]
}

export interface Session {
  id: string
  workout_id: string | null
  kind: 'gym' | 'home'
  started_at: string
  finished_at: string | null
  updated_at: string
  deleted: boolean
}

export interface SetEntry {
  id: string
  session_id: string
  exercise_id: string
  position: number
  weight_kg: number
  reps: number
  rir: number
  created_at: string
  updated_at: string
  deleted: boolean
}

export interface Weight {
  day: string
  kg: number
  updated_at: string
  deleted: boolean
}

export interface Plan {
  workouts: Workout[]
  exercises: Exercise[]
}
