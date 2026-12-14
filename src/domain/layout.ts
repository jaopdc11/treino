import { setsFor } from './prescription'
import type { Exercise, ExtraExercise, Session, SessionLayout, Workout, WorkoutExercise } from './types'

export function emptyLayout(): SessionLayout {
  return { swaps: {}, skipped: [], extras: [] }
}

/** The session's layout with every field present (older sessions have none). */
export function layoutOf(session: Session): SessionLayout {
  const l = session.layout
  return { swaps: { ...(l?.swaps ?? {}) }, skipped: [...(l?.skipped ?? [])], extras: [...(l?.extras ?? [])] }
}

export interface Slot {
  /** Stable within the current layout: "p<position>" for plan slots, "x<index>" for extras. */
  key: string
  source: 'plan' | 'extra'
  /** Plan position for plan slots, index into `extras` for extras. */
  position: number
  /** Exercise of the plan slot (or of the extra). */
  baseId: string
  /** Exercise done today (the swap, if any). */
  exerciseId: string
  /** Sets and rep range of the slot; synthesized for extras. */
  we: WorkoutExercise
  skipped: boolean
}

/** Plan slots by position, with today's swaps and skips applied, then today's extras. */
export function slotsFor(workout: Workout, layout: SessionLayout): Slot[] {
  const plan: Slot[] = [...workout.exercises]
    .sort((a, b) => a.position - b.position)
    .map((we) => ({
      key: `p${we.position}`,
      source: 'plan',
      position: we.position,
      baseId: we.exercise_id,
      exerciseId: layout.swaps[String(we.position)] ?? we.exercise_id,
      we,
      skipped: layout.skipped.includes(we.position),
    }))
  const extras: Slot[] = layout.extras.map((x, i) => ({
    key: `x${i}`,
    source: 'extra',
    position: i,
    baseId: x.exercise_id,
    exerciseId: x.exercise_id,
    we: { position: 1000 + i, exercise_id: x.exercise_id, full_sets: x.full_sets, rep_min: x.rep_min, rep_max: x.rep_max, note: null },
    skipped: false,
  }))
  return [...plan, ...extras]
}

/** Sets prescribed for the slot: the plan's ramp-up for plan slots, the chosen count for extras. */
export function prescribedSets(slot: Slot, week: number): number {
  if (slot.skipped) return 0
  return slot.source === 'extra' ? slot.we.full_sets : setsFor(slot.we, week)
}

export function defaultExtra(ex: Exercise): ExtraExercise {
  return ex.kind === 'compound'
    ? { exercise_id: ex.id, full_sets: 3, rep_min: 8, rep_max: 12 }
    : { exercise_id: ex.id, full_sets: 3, rep_min: 12, rep_max: 15 }
}

/** Swaps the exercise of a plan position for today; null (or the plan's own exercise) clears the swap. */
export function withSwap(l: SessionLayout, position: number, exerciseId: string | null): SessionLayout {
  const swaps = { ...l.swaps }
  if (exerciseId === null) delete swaps[String(position)]
  else swaps[String(position)] = exerciseId
  return { ...l, swaps }
}

export function withSkip(l: SessionLayout, position: number, skip: boolean): SessionLayout {
  const rest = l.skipped.filter((p) => p !== position)
  return { ...l, skipped: skip ? [...rest, position].sort((a, b) => a - b) : rest }
}

export function withExtra(l: SessionLayout, extra: ExtraExercise): SessionLayout {
  return { ...l, extras: [...l.extras, extra] }
}

export function withoutExtra(l: SessionLayout, index: number): SessionLayout {
  return { ...l, extras: l.extras.filter((_, i) => i !== index) }
}

export function withExtraExercise(l: SessionLayout, index: number, exerciseId: string): SessionLayout {
  return { ...l, extras: l.extras.map((x, i) => (i === index ? { ...x, exercise_id: exerciseId } : x)) }
}

/** After a plan position is removed (and the rest renumbered), keeps today's swaps and skips on the same exercises. */
export function afterRemoval(l: SessionLayout, removed: number, list: WorkoutExercise[]): SessionLayout {
  const order = [...list].sort((a, b) => a.position - b.position).map((we) => we.position)
  const remap = new Map<number, number>()
  order.filter((p) => p !== removed).forEach((p, i) => remap.set(p, i + 1))
  const swaps: Record<string, string> = {}
  for (const [k, v] of Object.entries(l.swaps)) {
    const to = remap.get(Number(k))
    if (to !== undefined) swaps[String(to)] = v
  }
  const skipped = l.skipped.flatMap((p) => {
    const to = remap.get(p)
    return to === undefined ? [] : [to]
  })
  return { ...l, swaps, skipped }
}

// ── Plan list edits (bodies for PUT /workouts/{id}/exercises) ──────────────

const sorted = (list: WorkoutExercise[]) => [...list].sort((a, b) => a.position - b.position)

/** Replaces the exercise of one position, keeping its sets, reps and note. */
export function replaceAt(list: WorkoutExercise[], position: number, exerciseId: string): WorkoutExercise[] {
  return sorted(list).map((we) => (we.position === position ? { ...we, exercise_id: exerciseId } : we))
}

/** Removes one position and renumbers the rest 1..n. */
export function removeAt(list: WorkoutExercise[], position: number): WorkoutExercise[] {
  return sorted(list)
    .filter((we) => we.position !== position)
    .map((we, i) => ({ ...we, position: i + 1 }))
}

/** Renumbers positions 1..n following the list order (not the old positions). */
export function renumber(list: WorkoutExercise[]): WorkoutExercise[] {
  return list.map((we, i) => ({ ...we, position: i + 1 }))
}

/** The workout's list in position order, numbered 1..n. */
export function inPlanOrder(list: WorkoutExercise[]): WorkoutExercise[] {
  return renumber(sorted(list))
}

/** Moves the exercise at `index` (in list order) up (-1) or down (+1); out of range does nothing. */
export function moveBy(list: WorkoutExercise[], index: number, delta: -1 | 1): WorkoutExercise[] {
  const to = index + delta
  if (index < 0 || to < 0 || index >= list.length || to >= list.length) return list
  const next = list.slice()
  ;[next[index], next[to]] = [next[to], next[index]]
  return next
}

/** Appends an exercise at the end of the workout. */
export function append(list: WorkoutExercise[], extra: ExtraExercise): WorkoutExercise[] {
  const next = list.reduce((m, we) => Math.max(m, we.position), 0) + 1
  return [...sorted(list), { position: next, exercise_id: extra.exercise_id, full_sets: extra.full_sets, rep_min: extra.rep_min, rep_max: extra.rep_max, note: null }]
}
