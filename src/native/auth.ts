import { Capacitor } from '@capacitor/core'
import { NativeBiometric } from '@capgo/capacitor-native-biometric'
import { Preferences } from '@capacitor/preferences'

const SERVER = 'treino.api.jaopd.dev'
const DAY_KEY = 'unlockedDay'
// Web build: no fingerprint hardware, so the token lives in Preferences (localStorage) and
// the daily unlock is skipped. Native keeps the Keystore + fingerprint flow.
const WEB_TOKEN_KEY = 'webToken'
const isWeb = () => !Capacitor.isNativePlatform()

export async function saveToken(token: string): Promise<void> {
  if (isWeb()) return void (await Preferences.set({ key: WEB_TOKEN_KEY, value: token }))
  await NativeBiometric.setCredentials({ username: 'treino', password: token, server: SERVER })
}

export async function hasToken(): Promise<boolean> {
  if (isWeb()) return Boolean((await Preferences.get({ key: WEB_TOKEN_KEY })).value)
  try {
    const c = await NativeBiometric.getCredentials({ server: SERVER })
    return Boolean(c?.password)
  } catch {
    return false
  }
}

async function readToken(): Promise<string | null> {
  if (isWeb()) return (await Preferences.get({ key: WEB_TOKEN_KEY })).value || null
  try {
    const c = await NativeBiometric.getCredentials({ server: SERVER })
    return c?.password || null
  } catch {
    return null
  }
}

/** Returns the token without a prompt on the same local day; otherwise asks for the fingerprint once. */
export async function unlock(today: string): Promise<string | null> {
  if (isWeb()) return readToken()
  const { value } = await Preferences.get({ key: DAY_KEY })
  if (value !== today) {
    try {
      await NativeBiometric.verifyIdentity({
        reason: 'Confirme sua identidade para abrir o Treino.',
        title: 'Desbloquear',
        useFallback: true,
      })
    } catch {
      return null
    }
    await Preferences.set({ key: DAY_KEY, value: today })
  }
  return readToken()
}

export async function clearToken(): Promise<void> {
  if (isWeb()) await Preferences.remove({ key: WEB_TOKEN_KEY })
  try {
    await NativeBiometric.deleteCredentials({ server: SERVER })
  } catch {
    /* nothing stored */
  }
  await Preferences.remove({ key: DAY_KEY })
}

/** Marks today as unlocked (used right after a successful password login). */
export async function markUnlocked(today: string): Promise<void> {
  await Preferences.set({ key: DAY_KEY, value: today })
}
