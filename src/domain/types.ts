export type Kind = 'compound' | 'isolation'

export interface Muscle {
  muscle: string
  /** 1 = direct (main) muscle, 0.5 = indirect (secondary) muscle. */
  weight: 0.5 | 1
}

export interface Exercise {
  id: string
  name: string
  kind: Kind
  rest_seconds: number
  load_step_kg: number
  substitute_id: string | null
  /** Bodyweight exercise: sets carry reps only and weight_kg is stored as 0. */
  bodyweight: boolean
  /** One side at a time: reps are per side and one logged set means one set per side. */
  unilateral: boolean
  /** Created by the user (not part of the seeded plan). */
  custom: boolean
  muscles: Muscle[]
  updated_at: string
  /** Execution clip on YouTube, played muted and looped; absent for custom exercises. */
  video?: ExerciseVideo | null
}

export interface ExerciseVideo {
  youtube_id: string
  /** Clip bounds in seconds; null plays the whole video. */
  start: number | null
  end: number | null
  /** Portrait clip (Shorts), framed 9:16. */
  vertical: boolean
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
  updated_at: string
}

/** An exercise added to a single session, outside the plan. */
export interface ExtraExercise {
  exercise_id: string
  full_sets: number
  rep_min: number
  rep_max: number
}

/** Per-session changes to the workout's list, stored with the session. */
export interface SessionLayout {
  /** Plan position (as a string key) to the exercise done in its place today. */
  swaps: Record<string, string>
  /** Plan positions skipped today. */
  skipped: number[]
  extras: ExtraExercise[]
}

export interface Session {
  id: string
  workout_id: string | null
  kind: 'gym' | 'home'
  started_at: string
  finished_at: string | null
  updated_at: string
  deleted: boolean
  layout?: SessionLayout | null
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

/** A whole training day skipped on purpose, with its justification. */
export interface Skip {
  day: string
  reason: string
  updated_at: string
  deleted: boolean
}

export interface Plan {
  workouts: Workout[]
  exercises: Exercise[]
}
