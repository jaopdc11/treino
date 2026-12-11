import { Preferences } from '@capacitor/preferences'
import type { ThemeId } from './domain/xp'

/** RGB triplets. accent: the one strong colour; hi: its light tint (flame core, gradients); soft: dark tint for fills; ink: text on accent. */
export interface ThemeColors {
  label: string
  level: number
  accent: string
  hi: string
  soft: string
  ink: string
}

export const THEME_INFO: Record<ThemeId, ThemeColors> = {
  grafite: { label: 'Grafite', level: 1, accent: '255 138 61', hi: '255 206 150', soft: '74 34 12', ink: '28 12 3' },
  oceano: { label: 'Oceano', level: 2, accent: '61 184 255', hi: '178 228 255', soft: '8 46 74', ink: '3 18 31' },
  floresta: { label: 'Floresta', level: 4, accent: '52 211 153', hi: '174 244 212', soft: '8 58 42', ink: '2 24 16' },
  brasa: { label: 'Brasa', level: 6, accent: '255 90 78', hi: '255 186 160', soft: '82 20 16', ink: '32 5 4' },
  ametista: { label: 'Ametista', level: 8, accent: '183 148 255', hi: '226 212 255', soft: '48 28 92', ink: '20 8 40' },
}

export function applyTheme(id: ThemeId): void {
  const t = THEME_INFO[id]
  const r = document.documentElement.style
  r.setProperty('--accent', t.accent)
  r.setProperty('--accent-hi', t.hi)
  r.setProperty('--accent-soft', t.soft)
  r.setProperty('--accent-ink', t.ink)
  void Preferences.set({ key: 'theme', value: id })
}

export async function loadTheme(): Promise<ThemeId> {
  const { value } = await Preferences.get({ key: 'theme' })
  const id = (value && value in THEME_INFO ? value : 'grafite') as ThemeId
  applyTheme(id)
  return id
}
