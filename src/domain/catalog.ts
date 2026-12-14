import { muscleLabel } from './muscles'
import type { Exercise, Kind } from './types'

/** Lowercase without accents, so "remada" finds "Remada" and "biceps" finds "Bíceps". */
export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

export function matches(ex: Exercise, query: string): boolean {
  const q = normalize(query)
  return q === '' || normalize(ex.name).includes(q)
}

/** Direct (weight 1) muscles, in the exercise's own order. */
export function mainMuscles(ex: Exercise): string[] {
  return ex.muscles.filter((m) => m.weight === 1).map((m) => m.muscle)
}

/** The muscle an exercise is grouped under: its first direct muscle, else its first muscle. */
export function mainMuscle(ex: Exercise): string | null {
  return mainMuscles(ex)[0] ?? ex.muscles[0]?.muscle ?? null
}

const byName = (a: Exercise, b: Exercise) => a.name.localeCompare(b.name, 'pt-BR')

/**
 * Replacements for `replaced`: its substitute first, then exercises that share a direct muscle with it,
 * alphabetically. `exclude` (e.g. exercises already in today's workout) and `replaced` itself never appear.
 */
export function suggestions(all: Exercise[], replaced: Exercise | null, exclude: ReadonlySet<string> = new Set()): Exercise[] {
  if (!replaced) return []
  const skip = (e: Exercise) => e.id === replaced.id || exclude.has(e.id)
  const out: Exercise[] = []
  const sub = replaced.substitute_id ? all.find((e) => e.id === replaced.substitute_id) : undefined
  if (sub && !skip(sub)) out.push(sub)
  const direct = new Set(mainMuscles(replaced))
  const sharing = all
    .filter((e) => !skip(e) && e.id !== sub?.id && mainMuscles(e).some((m) => direct.has(m)))
    .sort(byName)
  return [...out, ...sharing]
}

export interface MuscleGroup {
  /** Muscle key, or null for exercises without muscles. */
  key: string | null
  label: string
  exercises: Exercise[]
}

/** Groups by main muscle (pt-BR label, alphabetical), names alphabetical; exercises without muscles go last. */
export function groupByMainMuscle(list: Exercise[]): MuscleGroup[] {
  const groups = new Map<string | null, Exercise[]>()
  for (const e of list) {
    const k = mainMuscle(e)
    groups.set(k, [...(groups.get(k) ?? []), e])
  }
  const named: MuscleGroup[] = [...groups.entries()]
    .filter((g): g is [string, Exercise[]] => g[0] !== null)
    .map(([key, exercises]) => ({ key, label: muscleLabel(key), exercises: exercises.sort(byName) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'))
  const none = groups.get(null)
  return none ? [...named, { key: null, label: 'Sem músculos definidos', exercises: none.sort(byName) }] : named
}

const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789'

/** Id for an exercise created in the app: "c_" plus 10 random lowercase alphanumerics. */
export function newCustomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return 'c_' + Array.from(bytes, (b) => ID_CHARS[b % ID_CHARS.length]).join('')
}

/** Same rest the seeded plan uses for each kind. */
export function defaultRest(kind: Kind): number {
  return kind === 'compound' ? 150 : 75
}

export interface ExerciseDraft {
  name: string
  kind: Kind
  bodyweight: boolean
  unilateral: boolean
  main: string[]
  secondary: string[]
}

/**
 * Builds the exercise to save from the form. Editing keeps the fields the form does not show
 * (substitute, load step); the rest follows the kind only while it is still that kind's default.
 */
export function buildExercise(draft: ExerciseDraft, existing: Exercise | null, now: string, id = newCustomId()): Exercise {
  const main = draft.main
  const secondary = draft.secondary.filter((m) => !main.includes(m))
  const muscles = [
    ...main.map((muscle) => ({ muscle, weight: 1 as const })),
    ...secondary.map((muscle) => ({ muscle, weight: 0.5 as const })),
  ]
  const rest =
    existing && existing.rest_seconds !== defaultRest(existing.kind) ? existing.rest_seconds : defaultRest(draft.kind)
  return {
    id: existing?.id ?? id,
    name: draft.name.trim(),
    kind: draft.kind,
    rest_seconds: rest,
    load_step_kg: existing?.load_step_kg ?? 2.5,
    substitute_id: existing?.substitute_id ?? null,
    bodyweight: draft.bodyweight,
    unilateral: draft.unilateral,
    custom: existing?.custom ?? true,
    muscles,
    updated_at: now,
  }
}
