import { ChevronRight, Play, Sparkles } from 'lucide-react'
import type { Plan, Session } from '../domain/types'
import { suggestedWorkout } from '../domain/prescription'
import { newId, nowIso } from '../data/ids'
import type { Store } from '../data/store'

export function startSession(store: Store, workoutId: string): Promise<string> {
  const id = newId()
  const now = nowIso()
  const session: Session = {
    id,
    workout_id: workoutId,
    kind: workoutId.startsWith('home') ? 'home' : 'gym',
    started_at: now,
    finished_at: null,
    updated_at: now,
    deleted: false,
  }
  return store.write({ path: `/sessions/${id}`, body: session, entity: 'session' }).then(() => id)
}

export default function WorkoutPicker({
  plan,
  today,
  onStart,
}: {
  plan: Plan
  today: string
  onStart: (workoutId: string) => void
}) {
  const suggested = suggestedWorkout(plan, today)
  const ordered = suggested
    ? [suggested, ...plan.workouts.filter((w) => w.id !== suggested.id)]
    : plan.workouts
  return (
    <div className="space-y-3 stagger">
      <header className="pt-1 pb-1">
        <div className="eyebrow">Treino</div>
        <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">Escolha o treino</h1>
      </header>
      {ordered.map((w, i) => {
        const isSug = w.id === suggested?.id
        return (
          <button
            key={w.id}
            onClick={() => onStart(w.id)}
            className={`${isSug ? 'card-hero' : 'card'} w-full flex items-center gap-4 p-4 text-left transition-transform active:scale-[0.99]`}
          >
            <span
              className={`num grid place-items-center w-12 h-12 shrink-0 rounded-2xl text-xl ${
                isSug ? 'text-accent-ink' : 'text-fg-muted bg-surface-3/70 border border-line/[0.06]'
              }`}
              style={isSug ? { background: 'radial-gradient(circle at 35% 30%, rgb(var(--accent-hi)), rgb(var(--accent)) 70%)', boxShadow: '0 0 18px rgb(var(--accent) / 0.45)' } : undefined}
              aria-hidden
            >
              {isSug ? <Play size={20} strokeWidth={2.5} fill="currentColor" className="ml-0.5" /> : String(i + 1).padStart(2, '0')}
            </span>
            <span className="flex-1 min-w-0">
              {isSug && (
                <span className="mb-0.5 flex items-center gap-1 text-xs font-semibold text-accent">
                  <Sparkles size={12} strokeWidth={2.5} />
                  Sugerido para hoje
                </span>
              )}
              <span className="block truncate text-lg font-bold tracking-tight">{w.name}</span>
              <span className="block text-sm text-fg-muted">{w.exercises.length} exercícios</span>
            </span>
            <ChevronRight size={20} strokeWidth={2.25} className="shrink-0 text-fg-faint" />
          </button>
        )
      })}
    </div>
  )
}
