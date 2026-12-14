import { ArrowDown, ArrowLeftRight, ArrowUp, Check, Minus, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { writeWorkoutList } from '../data/planOps'
import type { Store } from '../data/store'
import { useStoreState } from '../data/useStore'
import { defaultExtra, inPlanOrder, moveBy, renumber } from '../domain/layout'
import type { Exercise, Workout, WorkoutExercise } from '../domain/types'
import BackButton from './BackButton'
import ExercisePicker from './ExercisePicker'

/** Same limits as the API (PUT /workouts/{id}/exercises). */
const MAX_EXERCISES = 20
const MAX_SETS = 10
const MAX_REPS = 50

type PickerState = null | { mode: 'add' } | { mode: 'swap'; index: number }

/**
 * Edits a workout's exercise list before training: sets and rep range, order, swap, remove and add.
 * Nothing is written until "Salvar treino"; the change applies to every future session of the workout.
 */
export default function WorkoutEditor({ store, workout, onDone }: { store: Store; workout: Workout; onDone: () => void }) {
  const state = useStoreState(store)
  const original = useMemo(() => inPlanOrder(workout.exercises), [workout.exercises])
  const [draft, setDraft] = useState<WorkoutExercise[]>(original)
  const [picker, setPicker] = useState<PickerState>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  const exercises = state.plan?.exercises
  const byId = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises])
  const inUse = useMemo(() => new Set(draft.map((we) => we.exercise_id)), [draft])
  const changed = JSON.stringify(renumber(draft)) !== JSON.stringify(original)

  const update = (i: number, patch: Partial<WorkoutExercise>) => setDraft((d) => d.map((we, j) => (j === i ? { ...we, ...patch } : we)))

  function pick(ex: Exercise) {
    const p = picker
    setPicker(null)
    if (!p) return
    if (p.mode === 'swap') {
      // The note described the old exercise.
      update(p.index, { exercise_id: ex.id, note: null })
      return
    }
    const x = defaultExtra(ex)
    setDraft((d) => [...d, { position: d.length + 1, exercise_id: ex.id, full_sets: x.full_sets, rep_min: x.rep_min, rep_max: x.rep_max, note: null }])
  }

  async function save() {
    setSaving(true)
    await writeWorkoutList(store, workout.id, renumber(draft))
    onDone()
  }

  const replacing = picker?.mode === 'swap' ? byId.get(draft[picker.index].exercise_id) ?? null : null

  return (
    <div className="space-y-3">
      <BackButton onClick={onDone} />
      <header className="pb-1">
        <div className="eyebrow">Editar treino</div>
        <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">{workout.name}</h1>
        <p className="mt-1 text-sm text-fg-muted">
          As mudanças valem para os próximos treinos. Nas quatro primeiras semanas, cada exercício faz no máximo duas séries.
        </p>
      </header>

      {draft.length === 0 && <div className="card p-6 text-center text-fg-muted">Nenhum exercício. Adicione ao menos um para salvar.</div>}

      <ol className="space-y-2.5" aria-label="Exercícios do treino">
        {draft.map((we, i) => {
          const ex = byId.get(we.exercise_id)
          const name = ex?.name ?? we.exercise_id
          return (
            <li key={`${we.exercise_id}-${i}`} className="card p-3.5">
              <div className="flex items-start gap-2">
                <span className="num w-6 shrink-0 pt-1 text-sm text-fg-faint" aria-hidden>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="flex-1 min-w-0 pt-0.5">
                  <span className="block font-semibold leading-snug">{name}</span>
                  {we.note && <span className="mt-0.5 block text-xs text-fg-muted">{we.note}</span>}
                </span>
                <button
                  onClick={() => setDraft((d) => moveBy(d, i, -1))}
                  disabled={i === 0}
                  aria-label={`Subir ${name}`}
                  className="icon-btn !w-10 !h-10 shrink-0"
                >
                  <ArrowUp size={17} strokeWidth={2.25} />
                </button>
                <button
                  onClick={() => setDraft((d) => moveBy(d, i, 1))}
                  disabled={i === draft.length - 1}
                  aria-label={`Descer ${name}`}
                  className="icon-btn !w-10 !h-10 shrink-0"
                >
                  <ArrowDown size={17} strokeWidth={2.25} />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <Stepper label="Séries" name={name} value={we.full_sets} min={1} max={MAX_SETS} onChange={(v) => update(i, { full_sets: v })} />
                <Stepper label="Reps mín." name={name} value={we.rep_min} min={1} max={we.rep_max} onChange={(v) => update(i, { rep_min: v })} />
                <Stepper label="Reps máx." name={name} value={we.rep_max} min={we.rep_min} max={MAX_REPS} onChange={(v) => update(i, { rep_max: v })} />
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button onClick={() => setPicker({ mode: 'swap', index: i })} className="btn btn-secondary min-h-[44px] text-sm">
                  <ArrowLeftRight size={16} strokeWidth={2.25} />
                  Trocar
                </button>
                <button
                  onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}
                  className="btn min-h-[44px] border border-bad/25 bg-bad/[0.06] text-sm text-bad"
                >
                  <Trash2 size={16} strokeWidth={2.25} />
                  Remover
                </button>
              </div>
            </li>
          )
        })}
      </ol>

      <button
        onClick={() => setPicker({ mode: 'add' })}
        disabled={draft.length >= MAX_EXERCISES}
        className="btn btn-secondary w-full h-14 rounded-[22px]"
      >
        <Plus size={17} strokeWidth={2.5} />
        {draft.length >= MAX_EXERCISES ? `Limite de ${MAX_EXERCISES} exercícios` : 'Adicionar exercício'}
      </button>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button onClick={onDone} className="btn btn-secondary">
          Cancelar
        </button>
        <button onClick={() => void save()} disabled={!changed || draft.length === 0 || saving} className="btn btn-primary">
          <Check size={18} strokeWidth={3} />
          Salvar treino
        </button>
      </div>

      {picker && (
        <ExercisePicker
          store={store}
          title={picker.mode === 'add' ? 'Adicionar exercício' : 'Trocar exercício'}
          replacing={replacing}
          exclude={inUse}
          onSelect={pick}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  )
}

function Stepper({
  label,
  name,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  name: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
}) {
  return (
    <div className="min-w-0">
      <div className="eyebrow mb-1 pl-1 !text-[10px]">{label}</div>
      <div className="flex items-center justify-between rounded-2xl border border-line/[0.09] bg-canvas/70">
        <button
          aria-label={`Diminuir ${label.toLowerCase()} de ${name}`}
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="icon-btn !w-9 !h-11"
        >
          <Minus size={16} strokeWidth={2.5} />
        </button>
        <span className="num text-lg text-fg" aria-live="polite">
          {value}
        </span>
        <button
          aria-label={`Aumentar ${label.toLowerCase()} de ${name}`}
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          className="icon-btn !w-9 !h-11"
        >
          <Plus size={16} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  )
}
