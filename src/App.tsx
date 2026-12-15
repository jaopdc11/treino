import { App as CapApp } from '@capacitor/app'
import { ChartNoAxesColumn, Dumbbell, House, UserRound, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createStore, type Store } from './data/store'
import { flush, pull, startSyncTriggers } from './data/sync'
import { useStoreState } from './data/useStore'
import { localDay } from './domain/dates'
import { firstGymDay, weekIndex } from './domain/prescription'
import type { RuleKey } from './domain/sources'
import { qualifyingDays } from './domain/streak'
import type { Session } from './domain/types'
import { movingAverage7, weeklyRate } from './domain/weight'
import { clearToken, hasToken, unlock } from './native/auth'
import { updateWidget } from './native/widget'
import BackButton from './components/BackButton'
import Exercises from './screens/Exercises'
import History from './screens/History'
import Home from './screens/Home'
import Locked from './screens/Locked'
import Login from './screens/Login'
import Profile from './screens/Profile'
import Progress from './screens/Progress'
import WrappedViewer from './components/wrapped/WrappedViewer'
import type { Period } from './domain/wrapped/types'
import Sources from './screens/Sources'
import WeightEntry from './screens/WeightEntry'
import Workout from './screens/Workout'
import WorkoutPicker, { startSession } from './screens/WorkoutPicker'
import { loadTheme } from './theme'

type Phase = 'boot' | 'login' | 'locked' | 'ready'
type Tab = 'home' | 'workout' | 'progress' | 'profile'
type Overlay = null | { kind: 'weight' } | { kind: 'sources'; focus: RuleKey | null } | { kind: 'exercises' } | { kind: 'history' }

const TABS: [Tab, string, LucideIcon][] = [
  ['home', 'Início', House],
  ['workout', 'Treino', Dumbbell],
  ['progress', 'Progresso', ChartNoAxesColumn],
  ['profile', 'Perfil', UserRound],
]

const today = () => localDay(new Date().toISOString())

/** An unfinished session started this long ago is still resumed after midnight (e.g. app killed at 23:55). */
const RESUME_MS = 6 * 3600_000

/**
 * Session shown on the Treino tab. The pinned one (just started or just finished) wins, so the
 * finish screen stays up; otherwise the latest unfinished session from today or the last few hours.
 */
export function currentSession(sessions: Session[], activeId: string | null, day: string, now = Date.now()): Session | undefined {
  const pinned = activeId ? sessions.find((s) => s.id === activeId && !s.deleted) : undefined
  if (pinned) return pinned
  return sessions
    .filter(
      (s) =>
        !s.deleted &&
        !s.finished_at &&
        (localDay(s.started_at) === day || now - Date.parse(s.started_at) < RESUME_MS),
    )
    .sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))[0]
}

export default function App() {
  const [phase, setPhase] = useState<Phase>('boot')
  const [failed, setFailed] = useState(false)
  const [store, setStore] = useState<Store | null>(null)
  const tokenRef = useRef<string | null>(null)
  const storeRef = useRef<Store | null>(null)

  useEffect(() => {
    void loadTheme()
    void hasToken().then((ok) => setPhase(ok ? 'locked' : 'login'))
  }, [])

  const logout = useCallback(async () => {
    tokenRef.current = null
    await clearToken()
    setPhase('login')
  }, [])

  const sync = useCallback(async (s: Store) => {
    const token = tokenRef.current
    if (!token) return
    const r = await flush(s, token)
    if (r === 'auth') return void logout()
    if (r === 'ok') {
      try {
        await pull(s, token)
      } catch {
        /* offline: keep the cache */
      }
    }
  }, [logout])

  const enter = useCallback(
    async (token: string) => {
      tokenRef.current = token
      if (!storeRef.current) {
        const s = await createStore({ onWrite: (st) => void sync(st) })
        storeRef.current = s
        setStore(s)
      }
      setPhase('ready')
      void sync(storeRef.current)
    },
    [sync],
  )

  const tryUnlock = useCallback(async () => {
    const t = await unlock(today())
    if (t) {
      setFailed(false)
      await enter(t)
    } else {
      setFailed(true)
    }
  }, [enter])

  useEffect(() => {
    if (phase !== 'ready' || !store) return
    return startSyncTriggers(store, () => tokenRef.current, () => void logout())
  }, [phase, store, logout])

  if (phase === 'boot') return <div className="min-h-screen bg-canvas" />
  if (phase === 'login') return <Login onDone={(t) => void enter(t)} />
  if (phase === 'locked' || !store) return <Locked onUnlock={tryUnlock} failed={failed} />
  return <Shell store={store} onLogout={() => void logout()} />
}

function Shell({ store, onLogout }: { store: Store; onLogout: () => void }) {
  const state = useStoreState(store)
  const [tab, setTab] = useState<Tab>('home')
  const [overlay, setOverlay] = useState<Overlay>(null)
  // The retrospective opens full screen over the Progress tab, which stays mounted behind it.
  const [wrapped, setWrapped] = useState<Period | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const day = today()

  // Keep the home-screen widget in step with the weights (covers local writes and pulls).
  const lastWidget = useRef('')
  useEffect(() => {
    const ws = state.weights
    const data = {
      kg: ws.find((w) => w.day === day && !w.deleted)?.kg ?? null,
      avg7: movingAverage7(ws, day),
      rateKgWeek: weeklyRate(ws, day),
      day,
    }
    const key = JSON.stringify(data)
    if (key === lastWidget.current) return
    lastWidget.current = key
    void updateWidget(data)
  }, [state.weights, day])

  useEffect(() => {
    const h = CapApp.addListener('appUrlOpen', (e) => {
      if (e.url.startsWith('treino://peso')) {
        setWrapped(null)
        setOverlay({ kind: 'weight' })
      }
    })
    return () => void h.then((x) => x.remove())
  }, [])


  async function begin(workoutId: string) {
    const id = await startSession(store, workoutId)
    setActiveId(id)
    setOverlay(null)
    setTab('workout')
  }

  let body
  if (overlay?.kind === 'weight') {
    body = (
      <div>
        <BackButton onClick={() => setOverlay(null)} />
        <WeightEntry store={store} today={day} onDone={() => setOverlay(null)} />
      </div>
    )
  } else if (overlay?.kind === 'sources') {
    body = (
      <div>
        <BackButton onClick={() => setOverlay(null)} />
        <Sources focus={overlay.focus} />
      </div>
    )
  } else if (overlay?.kind === 'exercises') {
    body = <Exercises store={store} onBack={() => setOverlay(null)} />
  } else if (overlay?.kind === 'history') {
    body = <History store={store} onBack={() => setOverlay(null)} />
  } else if (tab === 'home') {
    body = <Home store={store} today={day} onStart={(id) => void begin(id)} onWeight={() => setOverlay({ kind: 'weight' })} onPick={() => { setActiveId(null); setTab('workout') }} />
  } else if (tab === 'workout') {
    const cur = currentSession(state.sessions, activeId, day)
    body = cur ? (
      <Workout store={store} sessionId={cur.id} today={day} onSource={(r) => setOverlay({ kind: 'sources', focus: r })} onFinish={() => setActiveId(cur.id)} onDone={() => { setActiveId(null); setTab('home') }} onDiscard={() => setActiveId(null)} />
    ) : state.plan ? (
      <WorkoutPicker
        store={store}
        plan={state.plan}
        today={day}
        week={weekIndex(day, firstGymDay(state.sessions))}
        skips={state.skips}
        done={qualifyingDays(state.sessions, state.sets)}
        onStart={(id) => void begin(id)}
      />
    ) : (
      <div className="card p-6 text-center text-fg-muted">Aguardando o plano de treino. Conecte-se à internet uma vez.</div>
    )
  } else if (tab === 'progress') {
    body = <Progress store={store} today={day} onHistory={() => setOverlay({ kind: 'history' })} onWrapped={setWrapped} />
  } else {
    body = (
      <Profile
        store={store}
        today={day}
        onLogout={onLogout}
        onSources={() => setOverlay({ kind: 'sources', focus: null })}
        onExercises={() => setOverlay({ kind: 'exercises' })}
      />
    )
  }

  return (
    <div className="min-h-screen bg-canvas text-fg">
      <div className="ambient" aria-hidden />
      <main
        key={overlay?.kind ?? tab}
        className="animate-enter relative z-[1] mx-auto max-w-xl px-4"
        style={{
          paddingTop: 'max(1.25rem, calc(var(--safe-top) + 0.75rem))',
          paddingBottom: 'calc(var(--nav-h) + var(--safe-bottom) + 1.5rem)',
        }}
      >
        {body}
      </main>
      {wrapped && <WrappedViewer state={state} period={wrapped} today={day} onClose={() => setWrapped(null)} />}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-line/[0.07] bg-canvas/85 backdrop-blur-xl"
        style={{ paddingBottom: 'var(--safe-bottom)', boxShadow: '0 -12px 32px -12px rgb(0 0 0 / 0.8)' }}
      >
        <div className="mx-auto max-w-xl flex px-2" style={{ height: 'var(--nav-h)' }}>
          {TABS.map(([id, label, Icon]) => {
            const active = tab === id && !overlay
            return (
              <button
                key={id}
                onClick={() => {
                  setOverlay(null)
                  setTab(id)
                }}
                aria-current={active ? 'page' : undefined}
                className="group flex-1 flex flex-col items-center justify-center gap-1 min-h-[48px]"
              >
                <span
                  className={`grid place-items-center h-8 w-14 rounded-full transition-all duration-300 ease-out ${
                    active ? 'bg-accent/15 text-accent' : 'text-fg-faint group-active:scale-90'
                  }`}
                  style={active ? { boxShadow: 'inset 0 0 0 1px rgb(var(--accent) / 0.25), 0 0 16px rgb(var(--accent) / 0.2)' } : undefined}
                >
                  <Icon size={21} strokeWidth={active ? 2.4 : 2} />
                </span>
                <span className={`text-[11px] leading-none tracking-wide transition-colors ${active ? 'text-accent font-semibold' : 'text-fg-faint font-medium'}`}>
                  {label}
                </span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
