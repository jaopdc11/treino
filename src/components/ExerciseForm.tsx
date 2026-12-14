import { Check } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { buildExercise, mainMuscles } from '../domain/catalog'
import { MUSCLE_KEYS, muscleLabel } from '../domain/muscles'
import type { Exercise, Kind } from '../domain/types'
import { nowIso } from '../data/ids'

interface Props {
  /** Exercise being edited; null creates a new one. */
  initial: Exercise | null
  /** Name to start with when creating (e.g. the search text). */
  initialName?: string
  onSubmit: (ex: Exercise) => void | Promise<void>
  onCancel: () => void
  /** Where the sticky actions stop (e.g. above the bottom navigation). */
  bottomOffset?: string
  /** Padding under the actions (e.g. the safe area when they touch the screen edge). */
  bottomPadding?: string
}

function Switch({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex w-full items-center gap-3 px-3.5 min-h-[60px] py-2 text-left active:bg-surface-3/40"
    >
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs text-fg-muted">{hint}</span>
      </span>
      <span
        aria-hidden
        className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-200 ${
          on ? 'border-accent/60 bg-accent' : 'border-line/10 bg-surface-3'
        }`}
      >
        <span
          className={`absolute top-[2px] h-[22px] w-[22px] rounded-full shadow transition-transform duration-200 ${
            on ? 'translate-x-[22px] bg-accent-ink' : 'translate-x-[2px] bg-fg-muted'
          }`}
        />
      </span>
    </button>
  )
}

function MuscleChips({
  title,
  hint,
  selected,
  onToggle,
}: {
  title: string
  hint: string
  selected: string[]
  onToggle: (key: string) => void
}) {
  return (
    <fieldset>
      <legend className="eyebrow mb-1 px-1">{title}</legend>
      <p className="mb-2.5 px-1 text-xs text-fg-muted">{hint}</p>
      <div className="flex flex-wrap gap-2">
        {MUSCLE_KEYS.map((k) => {
          const on = selected.includes(k)
          return (
            <button
              key={k}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(k)}
              className={`btn !min-h-[40px] rounded-full border px-3.5 text-sm ${
                on ? 'border-accent/60 bg-accent/15 text-accent' : 'border-line/10 bg-surface-3/40 text-fg'
              }`}
            >
              {on && <Check size={14} strokeWidth={3} />}
              {muscleLabel(k)}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Quick exercise form: only the name is required, so it can be filled mid-workout and completed later. */
export default function ExerciseForm({ initial, initialName = '', onSubmit, onCancel, bottomOffset = '0px', bottomPadding = 'calc(var(--safe-bottom) + 0.75rem)' }: Props) {
  const [name, setName] = useState(initial?.name ?? initialName.trim())
  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'isolation')
  const [bodyweight, setBodyweight] = useState(initial?.bodyweight ?? false)
  const [unilateral, setUnilateral] = useState(initial?.unilateral ?? false)
  const [main, setMain] = useState<string[]>(initial ? mainMuscles(initial) : [])
  const [secondary, setSecondary] = useState<string[]>(
    initial ? initial.muscles.filter((m) => m.weight !== 1).map((m) => m.muscle) : [],
  )
  const [erro, setErro] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const toggle = (list: string[], k: string) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setErro('Informe o nome do exercício.')
    setErro(null)
    setBusy(true)
    try {
      await onSubmit(buildExercise({ name, kind, bodyweight, unilateral, main, secondary }, initial, nowIso()))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-5" noValidate>
      <label className="block">
        <span className="eyebrow mb-1.5 block px-1">Nome</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus={!initial}
          enterKeyHint="done"
          aria-invalid={erro !== null}
          className="field h-12 px-4 text-base"
          placeholder="Ex.: Abdominal oblíquo"
        />
      </label>

      <fieldset>
        <legend className="eyebrow mb-1.5 px-1">Tipo</legend>
        <div className="grid grid-cols-2 gap-1 rounded-2xl border border-line/[0.09] bg-canvas/70 p-1">
          {(
            [
              ['compound', 'Composto'],
              ['isolation', 'Isolado'],
            ] as [Kind, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`btn !min-h-[44px] rounded-xl text-sm ${kind === k ? 'bg-accent/15 text-accent shadow-[inset_0_0_0_1px_rgb(var(--accent)/0.4)]' : 'text-fg-muted'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="well overflow-hidden divide-y divide-line/[0.06]">
        <Switch label="Peso do corpo" hint="Sem campo de carga; registra apenas as repetições." on={bodyweight} onChange={setBodyweight} />
        <Switch label="Um lado por vez" hint="Repetições contadas por lado; uma série vale para cada lado." on={unilateral} onChange={setUnilateral} />
      </div>

      <MuscleChips
        title="Músculos principais"
        hint="Opcional. Cada série conta inteira no volume semanal."
        selected={main}
        onToggle={(k) => {
          setMain((m) => toggle(m, k))
          setSecondary((s) => s.filter((x) => x !== k))
        }}
      />
      <MuscleChips
        title="Músculos secundários"
        hint="Opcional. Cada série conta metade no volume semanal."
        selected={secondary}
        onToggle={(k) => {
          setSecondary((s) => toggle(s, k))
          setMain((m) => m.filter((x) => x !== k))
        }}
      />

      {erro && (
        <p role="alert" className="rounded-xl bg-bad/10 border border-bad/25 px-3 py-2 text-sm text-bad">
          {erro}
        </p>
      )}

      <div
        className="sticky z-10 -mx-4 grid grid-cols-2 gap-2 px-4 pt-3"
        style={{ bottom: bottomOffset, paddingBottom: bottomPadding, background: 'linear-gradient(180deg, rgb(var(--canvas) / 0) 0%, rgb(var(--canvas) / 0.96) 30%)' }}
      >
        <button type="button" onClick={onCancel} className="btn btn-secondary">
          Cancelar
        </button>
        <button type="submit" disabled={busy} className="btn btn-primary">
          <Check size={18} strokeWidth={3} />
          Salvar
        </button>
      </div>
    </form>
  )
}
