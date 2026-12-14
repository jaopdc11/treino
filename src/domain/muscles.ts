/** pt-BR labels for every muscle key the API knows. */
export const MUSCLE_PT: Record<string, string> = {
  chest: 'Peitoral',
  front_delts: 'Deltoide anterior',
  side_delts: 'Deltoide lateral',
  rear_delts: 'Deltoide posterior',
  rotator_cuff: 'Manguito rotador',
  traps: 'Trapézio',
  lats: 'Dorsais',
  mid_back: 'Meio das costas',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  abs: 'Abdômen',
  obliques: 'Oblíquos',
  quads: 'Quadríceps',
  hamstrings: 'Posteriores da coxa',
  glutes: 'Glúteos',
  adductors: 'Adutores',
  calves: 'Panturrilhas',
}

/** Anatomical order, top to bottom, used for the muscle chips. */
export const MUSCLE_KEYS: string[] = Object.keys(MUSCLE_PT)

export function muscleLabel(key: string): string {
  return MUSCLE_PT[key] ?? key
}
