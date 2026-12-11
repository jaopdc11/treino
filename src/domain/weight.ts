import { addDays } from './dates'
import type { Weight } from './types'

export function movingAverage7(weights: Weight[], day: string): number | null {
  const from = addDays(day, -6)
  const xs = weights.filter((w) => !w.deleted && w.day >= from && w.day <= day)
  if (xs.length === 0) return null
  return xs.reduce((a, w) => a + w.kg, 0) / xs.length
}

export function weeklyRate(weights: Weight[], today: string): number | null {
  const now = movingAverage7(weights, today)
  const prev = movingAverage7(weights, addDays(today, -7))
  if (now === null || prev === null) return null
  return now - prev
}

export function rateStatus(rate: number): 'below' | 'on_target' | 'above' {
  if (rate < 0.25) return 'below'
  if (rate <= 0.5) return 'on_target'
  return 'above'
}
