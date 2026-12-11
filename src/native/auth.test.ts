import { beforeEach, expect, test, vi } from 'vitest'

const prefs = new Map<string, string>()
const verify = vi.fn()
let native = true
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native } }))
vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: async ({ key }: { key: string }) => ({ value: prefs.get(key) ?? null }),
    set: async ({ key, value }: { key: string; value: string }) => void prefs.set(key, value),
    remove: async ({ key }: { key: string }) => void prefs.delete(key),
  },
}))
vi.mock('@capgo/capacitor-native-biometric', () => ({
  NativeBiometric: {
    verifyIdentity: (o: unknown) => verify(o),
    getCredentials: async () => ({ username: 'treino', password: 'tok' }),
    setCredentials: async () => {},
    deleteCredentials: async () => {},
  },
}))

import { hasToken, saveToken, unlock } from './auth'

beforeEach(() => {
  native = true
  prefs.clear()
  verify.mockReset()
})

test('same day does not prompt', async () => {
  prefs.set('unlockedDay', '2026-12-12')
  expect(await unlock('2026-12-12')).toBe('tok')
  expect(verify).not.toHaveBeenCalled()
})

test('new day prompts and stores day', async () => {
  prefs.set('unlockedDay', '2026-12-11')
  verify.mockResolvedValue(undefined)
  expect(await unlock('2026-12-12')).toBe('tok')
  expect(verify).toHaveBeenCalledTimes(1)
  expect(prefs.get('unlockedDay')).toBe('2026-12-12')
})

test('cancel returns null and keeps day unchanged', async () => {
  prefs.set('unlockedDay', '2026-12-11')
  verify.mockRejectedValue(new Error('cancel'))
  expect(await unlock('2026-12-12')).toBeNull()
  expect(prefs.get('unlockedDay')).toBe('2026-12-11')
})

test('web keeps the token in preferences and never prompts', async () => {
  native = false
  expect(await hasToken()).toBe(false)
  await saveToken('web-tok')
  expect(await hasToken()).toBe(true)
  expect(await unlock('2026-12-12')).toBe('web-tok')
  expect(verify).not.toHaveBeenCalled()
})
