import { ChevronRight, Pencil, Play, PlayCircle, Sparkles } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Exercise, Plan, Session, Skip, Workout, WorkoutExercise } from '../domain/types'
import { setsFor, suggestedWorkout } from '../domain/prescription'
import { newId, nowIso } from '../data/ids'
import type { Store } from '../data/store'
import BackButton from '../components/BackButton'
import ExerciseVideo from '../components/ExerciseVideo'
import WorkoutEditor from '../components/WorkoutEditor'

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
  store,
  plan,
  today,
  week,
  skips = [],
  done,
  onStart,
}: {
  /** Enables editing a workout from its preview. */
  store?: Store
  plan: Plan
  today: string
  week: number
  skips?: Skip[]
  /** Days already trained (they cancel a skip and its compensation). */
  done?: ReadonlySet<string>
  onStart: (workoutId: string) => void
}) {
  const [viewing, setViewing] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const suggested = suggestedWorkout(plan, today, skips, done)
  const ordered = useMemo(
    () => (suggested ? [suggested, ...plan.workouts.filter((w) => w.id !== suggested.id)] : plan.workouts),
    [plan, suggested],
  )

  const open = viewing ? plan.workouts.find((w) => w.id === viewing) : undefined
  if (open && editing && store) {
    return <WorkoutEditor store={store} workout={open} onDone={() => setEditing(false)} />
  }
  if (open) {
    return (
      <WorkoutPreview
        plan={plan}
        workout={open}
        week={week}
        onBack={() => setViewing(null)}
        onStart={() => onStart(open.id)}
        onEdit={store ? () => setEditing(true) : undefined}
      />
    )
  }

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
            onClick={() => setViewing(w.id)}
            aria-label={`Ver treino: ${w.name}`}
            className={`${isSug ? 'card-hero' : 'card'} w-full flex items-center gap-4 p-4 text-left transition-transform active:scale-[0.99]`}
          >
            <span
              className={`num grid place-items-center w-12 h-12 shrink-0 rounded-2xl text-xl ${
                isSug ? 'text-accent-ink' : 'text-fg-muted bg-surface-3/70 border border-line/[0.06]'
              }`}
              style={isSug ? { background: 'radial-gradient(circle at 35% 30%, rgb(var(--accent-hi)), rgb(var(--accent)) 70%)', boxShadow: '0 0 18px rgb(var(--accent) / 0.45)' } : undefined}
              aria-hidden
            >
              {isSug ? <Sparkles size={20} strokeWidth={2.25} /> : String(i + 1).padStart(2, '0')}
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

/** One exercise of the preview; tapping a name that has a clip opens it under the row. */
function PreviewRow({ we, ex, sets, order }: { we: WorkoutExercise; ex?: Exercise; sets: number; order: number }) {
  const [showVideo, setShowVideo] = useState(false)
  const name = ex?.name ?? we.exercise_id
  const video = ex?.video
  return (
    <li className="p-4">
      <div className="flex items-start gap-3">
        <span className="num w-6 shrink-0 pt-0.5 text-sm text-fg-faint" aria-hidden>
          {String(order).padStart(2, '0')}
        </span>
        <span className="flex-1 min-w-0">
          {video ? (
            <button
              onClick={() => setShowVideo((v) => !v)}
              aria-expanded={showVideo}
              className={`inline text-left font-semibold leading-snug transition-colors ${showVideo ? 'text-accent' : ''}`}
            >
              {name}
              <PlayCircle size={16} strokeWidth={2.25} className="ml-1.5 inline -mt-0.5 text-accent" aria-hidden />
              <span className="sr-only">{showVideo ? ' — ocultar execução' : ' — ver execução'}</span>
            </button>
          ) : (
            <span className="block font-semibold leading-snug">{name}</span>
          )}
          {we.note && <span className="mt-0.5 block text-sm text-fg-muted">{we.note}</span>}
        </span>
        <span className="shrink-0 pt-0.5 text-sm font-semibold text-fg-muted">
          {sets} × {we.rep_min === we.rep_max ? we.rep_min : `${we.rep_min}–${we.rep_max}`}
        </span>
      </div>
      {video && showVideo && (
        <div className="mt-3">
          <ExerciseVideo video={video} title={name} />
        </div>
      )}
    </li>
  )
}

function WorkoutPreview({
  plan,
  workout,
  week,
  onBack,
  onStart,
  onEdit,
}: {
  plan: Plan
  workout: Workout
  week: number
  onBack: () => void
  onStart: () => void
  onEdit?: () => void
}) {
  const rows = useMemo(() => {
    const byId = new Map(plan.exercises.map((e) => [e.id, e]))
    return [...workout.exercises]
      .sort((a, b) => a.position - b.position)
      .map((we) => ({ we, ex: byId.get(we.exercise_id), sets: setsFor(we, week) }))
  }, [plan, workout, week])
  const totalSets = rows.reduce((a, r) => a + r.sets, 0)

  return (
    <div className="space-y-3">
      <BackButton onClick={onBack} />
      <header className="flex items-end justify-between gap-3 pb-1">
        <div className="min-w-0">
          <div className="eyebrow">Treino</div>
          <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">{workout.name}</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {rows.length} exercícios · {totalSets} séries
          </p>
        </div>
        {onEdit && (
          <button onClick={onEdit} className="btn btn-secondary shrink-0 min-h-[44px] px-4 text-sm">
            <Pencil size={15} strokeWidth={2.25} />
            Editar
          </button>
        )}
      </header>

      <ol className="card divide-y divide-line/[0.06]" aria-label="Exercícios do treino">
        {rows.map(({ we, ex, sets }, i) => (
          <PreviewRow key={we.position} we={we} ex={ex} sets={sets} order={i + 1} />
        ))}
      </ol>

      <button onClick={onStart} className="btn btn-primary w-full justify-center rounded-[22px] px-5 py-4 text-lg font-bold">
        <Play size={20} strokeWidth={2.5} fill="currentColor" />
        Começar treino
      </button>
    </div>
  )
}
