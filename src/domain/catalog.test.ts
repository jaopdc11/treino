import { expect, test } from 'vitest'
import { buildExercise, defaultRest, groupByMainMuscle, mainMuscle, matches, newCustomId, normalize, suggestions } from './catalog'
import { ex } from './fixtures'
import { MUSCLE_PT } from './muscles'

const bulgaro = ex({ id: 'bulgarian_split_squat', name: 'Búlgaro', kind: 'compound', substitute_id: 'leg_press', muscles: [{ muscle: 'quads', weight: 1 }, { muscle: 'glutes', weight: 1 }] })
const legPress = ex({ id: 'leg_press', name: 'Leg press', kind: 'compound', muscles: [{ muscle: 'quads', weight: 1 }, { muscle: 'glutes', weight: 0.5 }] })
const extensora = ex({ id: 'reclined_leg_ext', name: 'Cadeira extensora', muscles: [{ muscle: 'quads', weight: 1 }] })
const hipThrust = ex({ id: 'hip_thrust', name: 'Elevação pélvica', muscles: [{ muscle: 'glutes', weight: 1 }] })
const stiff = ex({ id: 'romanian_deadlift', name: 'Stiff', muscles: [{ muscle: 'hamstrings', weight: 1 }, { muscle: 'glutes', weight: 0.5 }] })
const obliquo = ex({ id: 'c_abc', name: 'Abdominal oblíquo', custom: true, muscles: [] })
const all = [bulgaro, legPress, extensora, hipThrust, stiff, obliquo]

test('search ignores accents and case', () => {
  expect(normalize('  Búlgaro ')).toBe('bulgaro')
  expect(matches(bulgaro, 'BULG')).toBe(true)
  expect(matches(obliquo, 'obliquo')).toBe(true)
  expect(matches(stiff, 'leg')).toBe(false)
  expect(matches(stiff, '')).toBe(true)
})

test('suggestions: substitute first, then exercises sharing a direct muscle, alphabetically', () => {
  expect(suggestions(all, bulgaro).map((e) => e.id)).toEqual(['leg_press', 'reclined_leg_ext', 'hip_thrust'])
  // Indirect muscles do not make a suggestion (Stiff only hits glutes indirectly).
  expect(suggestions(all, bulgaro).map((e) => e.id)).not.toContain('romanian_deadlift')
  // Exercises already in the workout are left out, the substitute included.
  expect(suggestions(all, bulgaro, new Set(['leg_press'])).map((e) => e.id)).toEqual(['reclined_leg_ext', 'hip_thrust'])
  expect(suggestions(all, null)).toEqual([])
})

test('groups by main muscle label alphabetically, exercises without muscles last', () => {
  const g = groupByMainMuscle(all)
  expect(g.map((x) => x.label)).toEqual(['Glúteos', 'Posteriores da coxa', 'Quadríceps', 'Sem músculos definidos'])
  expect(g[2].exercises.map((e) => e.name)).toEqual(['Búlgaro', 'Cadeira extensora', 'Leg press'])
  expect(mainMuscle(ex({ muscles: [{ muscle: 'calves', weight: 0.5 }] }))).toBe('calves')
})

test('labels exist for every muscle key of the API', () => {
  for (const k of ['chest', 'front_delts', 'side_delts', 'rear_delts', 'rotator_cuff', 'lats', 'mid_back', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'traps', 'adductors', 'abs', 'obliques']) {
    expect(MUSCLE_PT[k]).toBeTruthy()
  }
})

test('custom ids are c_ plus 10 lowercase alphanumerics', () => {
  for (let i = 0; i < 20; i++) expect(newCustomId()).toMatch(/^c_[a-z0-9]{10}$/)
})

test('buildExercise creates a custom exercise with defaults from the kind', () => {
  const e = buildExercise(
    { name: ' Abdominal oblíquo ', kind: 'isolation', bodyweight: true, unilateral: true, main: ['obliques'], secondary: ['abs', 'obliques'] },
    null,
    T2,
    'c_0123456789',
  )
  expect(e).toEqual({
    id: 'c_0123456789',
    name: 'Abdominal oblíquo',
    kind: 'isolation',
    rest_seconds: defaultRest('isolation'),
    load_step_kg: 2.5,
    substitute_id: null,
    bodyweight: true,
    unilateral: true,
    custom: true,
    muscles: [
      { muscle: 'obliques', weight: 1 },
      { muscle: 'abs', weight: 0.5 },
    ],
    updated_at: T2,
  })
})

test('buildExercise editing keeps id, substitute, load step and a non-default rest', () => {
  const draft = { name: 'Búlgaro', kind: 'compound' as const, bodyweight: true, unilateral: true, main: ['quads'], secondary: [] }
  const e = buildExercise(draft, { ...bulgaro, rest_seconds: 120, load_step_kg: 2 }, T2)
  expect(e).toMatchObject({ id: 'bulgarian_split_squat', substitute_id: 'leg_press', load_step_kg: 2, rest_seconds: 120, custom: false, bodyweight: true })
  // A default rest follows a kind change.
  expect(buildExercise({ ...draft, kind: 'isolation' }, { ...bulgaro, rest_seconds: 150 }, T2).rest_seconds).toBe(75)
})

const T2 = '2026-12-14T10:00:00.000Z'
