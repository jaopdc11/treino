import { Check, Info, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { parseKg } from '../domain/parse'
import type { SetEntry } from '../domain/types'

export interface SetValues {
  weight_kg: number
  reps: number
  rir: number
}

interface Props {
  index: number
  saved?: SetEntry
  defaultKg: string
  /** Bodyweight exercise: no load field, the set is saved with 0 kg. */
  bodyweight?: boolean
  /** One side at a time: reps are per side (one logged set is one set per side). */
  unilateral?: boolean
  onSave: (v: SetValues) => void
  onDelete?: () => void
  /** Just saved by the user: play the confirmation animation. */
  fresh?: boolean
  /** Reports whether the row holds typed reps that were not saved (false again on unmount). */
  onDirtyChange?: (dirty: boolean) => void
}

/** Highest "Sobraram" value the API accepts. */
export const RIR_MAX = 10

const fieldCls = 'field num h-16 pt-4 text-center text-[30px] text-fg'
const kgText = (n: number) => String(n).replace('.', ',')

export default function SetRow({ index, saved, defaultKg, bodyweight = false, unilateral = false, onSave, onDelete, fresh, onDirtyChange }: Props) {
  const [kg, setKg] = useState(saved ? kgText(saved.weight_kg) : defaultKg)
  const [reps, setReps] = useState(saved ? String(saved.reps) : '')
  const [rir, setRir] = useState(saved ? saved.rir : 2)
  const [erro, setErro] = useState<string | null>(null)
  const [editing, setEditing] = useState(!saved)
  const [help, setHelp] = useState(false)

  const dirty =
    editing &&
    reps.trim() !== '' &&
    (!saved || reps.trim() !== String(saved.reps) || rir !== saved.rir || (!bodyweight && kg.trim() !== kgText(saved.weight_kg)))
  const report = useRef(onDirtyChange)
  useEffect(() => {
    report.current = onDirtyChange
  })
  useEffect(() => {
    report.current?.(dirty)
  }, [dirty])
  useEffect(() => () => report.current?.(false), [])

  function save() {
    const w = bodyweight ? 0 : parseKg(kg)
    if (w === null) return setErro('Informe uma carga válida.')
    const r = Number(reps)
    if (!Number.isInteger(r) || r < 1 || r > 100) return setErro('Informe as repetições.')
    setErro(null)
    setEditing(false)
    onSave({ weight_kg: w, reps: r, rir })
  }

  if (saved && !editing) {
    return (
      <div className={`flex items-center gap-3 rounded-2xl border border-accent/20 bg-accent-soft/30 pl-2.5 pr-1 py-1 ${fresh ? 'animate-pop' : ''}`}>
        <span
          className="grid place-items-center w-9 h-9 shrink-0 rounded-full text-accent-ink"
          style={{ background: 'radial-gradient(circle at 35% 30%, rgb(var(--accent-hi)), rgb(var(--accent)) 70%)', boxShadow: '0 0 12px rgb(var(--accent) / 0.4)' }}
          aria-hidden
        >
          <Check size={18} strokeWidth={3} className={fresh ? 'check-draw' : ''} />
        </span>
        <span className="flex-1 min-w-0">
          {bodyweight ? (
            <span className="block leading-none">
              <span className="num text-[26px]">{saved.reps}</span>
              <span className="text-sm font-semibold text-fg-muted">
                {' '}
                {saved.reps === 1 ? 'repetição' : 'repetições'}
                {unilateral && ' por lado'}
              </span>
            </span>
          ) : (
            <span className="block leading-none">
              <span className="num text-[26px]">{kgText(saved.weight_kg)}</span>
              <span className="text-sm font-semibold text-fg-muted"> kg × </span>
              <span className="num text-[26px]">{saved.reps}</span>
              {unilateral && <span className="text-sm font-semibold text-fg-muted"> por lado</span>}
            </span>
          )}
          <span className="block mt-1 text-xs text-fg-muted">
            Série {index} · sobraram {saved.rir}
          </span>
        </span>
        <button onClick={() => setEditing(true)} className="icon-btn" aria-label={`Editar série ${index}`}>
          <Pencil size={18} strokeWidth={2.25} />
        </button>
        {onDelete && (
          <button onClick={onDelete} className="icon-btn hover:text-bad" aria-label={`Excluir série ${index}`}>
            <Trash2 size={18} strokeWidth={2.25} />
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="rounded-2xl bg-surface-3/35 border border-line/[0.06] p-2.5 space-y-2.5">
      <div className="flex items-stretch gap-2">
        <span className="num grid place-items-center w-8 shrink-0 rounded-xl bg-canvas/50 text-base text-fg-faint" aria-hidden>
          {index}
        </span>
        {!bodyweight && (
          <label className="relative flex-1 min-w-0">
            <span className="eyebrow absolute top-1.5 inset-x-0 text-center !text-[10px] pointer-events-none">kg</span>
            <input
              inputMode="decimal"
              enterKeyHint="next"
              aria-label={`Carga da série ${index}`}
              value={kg}
              onChange={(e) => setKg(e.target.value)}
              onFocus={(e) => e.target.select()}
              className={fieldCls}
            />
          </label>
        )}
        <label className="relative flex-1 min-w-0">
          <span className="eyebrow absolute top-1.5 inset-x-0 text-center !text-[10px] pointer-events-none">
            {unilateral ? 'reps por lado' : 'reps'}
          </span>
          <input
            inputMode="numeric"
            enterKeyHint="done"
            aria-label={unilateral ? `Repetições por lado da série ${index}` : `Repetições da série ${index}`}
            value={reps}
            placeholder="0"
            onChange={(e) => setReps(e.target.value)}
            onFocus={(e) => e.target.select()}
            className={fieldCls}
          />
        </label>
      </div>
      <div className="flex items-end gap-2">
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setHelp((h) => !h)}
            aria-expanded={help}
            aria-label="O que é Sobraram"
            className="eyebrow mb-1 pl-1 !text-[10px] inline-flex items-center gap-1 transition-colors hover:text-fg-muted"
          >
            Sobraram
            <Info size={12} strokeWidth={2.5} aria-hidden />
          </button>
          <div className="flex items-center rounded-2xl bg-canvas/70 border border-line/[0.09]">
            <button aria-label="Diminuir" onClick={() => setRir(Math.max(0, rir - 1))} className="icon-btn" disabled={rir <= 0}>
              <Minus size={18} strokeWidth={2.5} />
            </button>
            <span className="num w-8 text-center text-2xl text-fg" aria-live="polite">
              {rir}
            </span>
            <button aria-label="Aumentar" onClick={() => setRir(Math.min(RIR_MAX, rir + 1))} className="icon-btn" disabled={rir >= RIR_MAX}>
              <Plus size={18} strokeWidth={2.5} />
            </button>
          </div>
        </div>
        <button onClick={save} className="btn btn-primary flex-1 h-[50px]">
          <Check size={18} strokeWidth={3} />
          Salvar série
        </button>
      </div>
      {help && (
        <p className="rounded-xl bg-canvas/50 border border-line/[0.06] px-3 py-2 text-xs leading-relaxed text-fg-muted">
          Repetições que você ainda conseguiria fazer ao terminar a série, antes da falha. Zero significa que não sairia
          mais nenhuma. O app usa esse número para decidir quando aumentar a carga.
        </p>
      )}
      {erro && (
        <p role="alert" className="rounded-xl bg-bad/10 border border-bad/25 px-3 py-2 text-sm text-bad">
          {erro}
        </p>
      )}
    </div>
  )
}
