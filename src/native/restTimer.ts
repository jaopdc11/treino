import { Capacitor, registerPlugin } from '@capacitor/core'
import { Haptics } from '@capacitor/haptics'
import { LocalNotifications } from '@capacitor/local-notifications'

/** Native end-of-rest alarm: beeps on the alarm stream (rings in silent mode) and ducks other apps' music. */
interface RestAlarmPlugin {
  schedule(opts: { at: number }): Promise<void>
  cancel(): Promise<void>
}
const RestAlarm = registerPlugin<RestAlarmPlugin>('RestAlarm')

const NOTIFICATION_ID = 1
const CHANNEL = 'rest'

let endsAt: number | null = null
let timer: ReturnType<typeof setInterval> | null = null
let channelReady = false
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((f) => f())
}

export function subscribeRest(fn: () => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

/** Seconds left, or null when no rest is running. */
export function restRemaining(): number | null {
  if (endsAt === null) return null
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
}

async function scheduleAlarm() {
  try {
    if (endsAt === null) await RestAlarm.cancel()
    else await RestAlarm.schedule({ at: endsAt })
  } catch {
    /* APK without the plugin: the notification below still fires */
  }
}

async function schedule() {
  // Web: no scheduled notification, the in-app countdown and vibration cover it.
  if (!Capacitor.isNativePlatform()) return
  await scheduleAlarm()
  try {
    if (!channelReady) {
      await LocalNotifications.createChannel({
        id: CHANNEL,
        name: 'Descanso entre séries',
        importance: 5,
        vibration: true,
      })
      channelReady = true
    }
    await LocalNotifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] })
    if (endsAt === null) return
    await LocalNotifications.schedule({
      notifications: [
        {
          id: NOTIFICATION_ID,
          title: 'Descanso encerrado',
          body: 'Próxima série.',
          channelId: CHANNEL,
          schedule: { at: new Date(endsAt), allowWhileIdle: true },
        },
      ],
    })
  } catch {
    /* web or permission denied: the in-app countdown still works */
  }
}

function tick() {
  if (endsAt === null) return
  if (Date.now() >= endsAt) {
    endsAt = null
    if (timer) clearInterval(timer)
    timer = null
    void Haptics.vibrate({ duration: 600 }).catch(() => {})
  }
  emit()
}

export async function startRest(seconds: number): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) await LocalNotifications.requestPermissions()
  } catch {
    /* ignore */
  }
  endsAt = Date.now() + seconds * 1000
  if (timer) clearInterval(timer)
  timer = setInterval(tick, 250)
  emit()
  await schedule()
}

export async function extendRest(seconds: number): Promise<void> {
  if (endsAt === null) return
  endsAt += seconds * 1000
  emit()
  await schedule()
}

export async function cancelRest(): Promise<void> {
  endsAt = null
  if (timer) clearInterval(timer)
  timer = null
  emit()
  await schedule()
}
