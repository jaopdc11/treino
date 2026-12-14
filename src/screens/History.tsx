import { CalendarX2, ChevronRight, Clock, Dumbbell, Layers } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import BackButton from '../components/BackButton'
import type { Store } from '../data/store'
import { useStoreState } from '../data/useStore'
import { fmtKg } from '../domain/format'
import { historyEntries, sessionLog, type HistoryEntry, type HistorySession } from '../domain/history'

const atNoon = (day: string) => new Date(`${day}T12:00:00`)
const weekdayShort = (day: string) => atNoon(day).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
const monthLabel = (day: string) => atNoon(day).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
const longDate = (day: string) => atNoon(day).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })

/** Past workouts (from Progresso): every session and skipped day, each session opening on its sets. */
export default function History({ store, onBack }: { store: Store; onBack: () => void }) {
  const state = useStoreState(store)
  const [openId, setOpenId] = useState<string | null>(null)
  const workouts = state.plan?.workouts
  const entries = useMemo(
    () => historyEntries(state.sessions, state.sets, state.skips, workouts ?? []),
    [state.sessions, state.sets, state.skips, workouts],
  )
  const months = useMemo(() => {
    const out: { label: string; items: HistoryEntry[] }[] = []
    for (const e of entries) {
      const label = monthLabel(e.day)
      const last = out[out.length - 1]
      if (last?.label === label) last.items.push(e)
      else out.push({ label, items: [e] })
    }
    return out
  }, [entries])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [openId])

  const open = openId ? entries.find((e): e is HistorySession => e.kind === 'session' && e.session.id === openId) : undefined
  if (open) return <SessionDetail store={store} entry={open} onBack={() => setOpenId(null)} />

  const trained = entries.filter((e) => e.kind === 'session').length

  return (
    <div className="space-y-4">
      <div>
        <BackButton onClick={onBack} />
        <header>
          <div className="eyebrow">Progresso</div>
          <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">Histórico</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {trained} {trained === 1 ? 'treino registrado' : 'treinos registrados'}
          </p>
        </header>
      </div>

      {entries.length === 0 && <div className="card p-6 text-center text-fg-muted">Nenhum treino registrado ainda.</div>}

      {months.map((m) => (
        <section key={m.label} className="space-y-2">
          <h2 className="eyebrow px-1 first-letter:uppercase">{m.label}</h2>
          <ul className="card divide-y divide-line/[0.06] overflow-hidden">
            {m.items.map((e) =>
              e.kind === 'skip' ? (
                <li key={`skip-${e.day}`} className="flex items-start gap-3 p-4">
                  <DayBadge day={e.day} muted />
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-1.5 font-semibold text-fg-muted">
                      <CalendarX2 size={15} strokeWidth={2.25} />
                      Treino pulado
                    </span>
                    <span className="mt-0.5 block text-sm text-fg-faint">{e.reason}</span>
                  </span>
                </li>
              ) : (
                <li key={e.session.id}>
                  <button
                    onClick={() => setOpenId(e.session.id)}
                    aria-label={`Ver treino ${e.workoutName} de ${longDate(e.day)}`}
                    className="flex w-full items-center gap-3 p-4 text-left active:bg-surface-3/40"
                  >
                    <DayBadge day={e.day} />
                    <span className="flex-1 min-w-0">
                      <span className="block truncate font-semibold">{e.workoutName}</span>
                      <span className="block text-sm text-fg-muted">
                        {e.sets} {e.sets === 1 ? 'série' : 'séries'}
                        {e.volume > 0 && ` · ${fmtKg(e.volume, 0)} kg`}
                        {e.minutes !== null && ` · ${e.minutes} min`}
                      </span>
                      {e.minutes === null && <span className="chip mt-1.5 border border-warn/25 bg-warn/10 text-warn">Não finalizado</span>}
                    </span>
                    <ChevronRight size={18} strokeWidth={2.25} className="shrink-0 text-fg-faint" />
                  </button>
                </li>
              ),
            )}
          </ul>
        </section>
      ))}
    </div>
  )
}

function DayBadge({ day, muted = false }: { day: string; muted?: boolean }) {
  return (
    <span
      className={`grid w-12 shrink-0 place-items-center rounded-2xl border border-line/[0.06] py-1.5 ${muted ? 'bg-surface-3/30 text-fg-faint' : 'bg-surface-3/70 text-fg'}`}
      aria-hidden
    >
      <span className="num text-xl leading-none">{Number(day.slice(8, 10))}</span>
      <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-fg-faint">{weekdayShort(day)}</span>
    </span>
  )
}

function SessionDetail({ store, entry, onBack }: { store: Store; entry: HistorySession; onBack: () => void }) {
  const state = useStoreState(store)
  const exercises = state.plan?.exercises
  const log = useMemo(() => sessionLog(entry.session.id, state.sets, exercises ?? []), [entry.session.id, state.sets, exercises])
  const stats: [typeof Layers, string, string][] = [
    [Layers, String(entry.sets), entry.sets === 1 ? 'série' : 'séries'],
    [Dumbbell, fmtKg(entry.volume, 0), 'kg de volume'],
    [Clock, entry.minutes === null ? '—' : String(entry.minutes), 'minutos'],
  ]

  return (
    <div className="space-y-4">
      <div>
        <BackButton onClick={onBack} />
        <header>
          <div className="eyebrow first-letter:uppercase">{longDate(entry.day)}</div>
          <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">{entry.workoutName}</h1>
          {entry.minutes === null && <p className="mt-1 text-sm text-fg-muted">Treino não finalizado.</p>}
        </header>
      </div>

      <ul className="grid grid-cols-3 gap-2.5">
        {stats.map(([Icon, value, label]) => (
          <li key={label} className="card px-3 py-3">
            <Icon size={16} strokeWidth={2.25} className="text-accent" />
            <div className="num mt-2 text-[28px] text-fg">{value}</div>
            <div className="mt-1 text-[11px] leading-tight text-fg-faint">{label}</div>
          </li>
        ))}
      </ul>

      {log.length === 0 && <div className="card p-6 text-center text-fg-muted">Nenhuma série registrada neste treino.</div>}

      {log.map((l) => (
        <section key={l.exerciseId} className="card p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="min-w-0 text-base font-bold tracking-tight">{l.name}</h2>
            {l.unilateral && <span className="shrink-0 text-xs text-fg-faint">por lado</span>}
          </div>
          <ol className="mt-2 space-y-1.5" aria-label={`Séries de ${l.name}`}>
            {l.sets.map((s, i) => (
              <li key={s.id} className="well flex items-center gap-3 px-3 py-2.5">
                <span className="num w-5 shrink-0 text-sm text-fg-faint">{i + 1}</span>
                <span className="flex-1 min-w-0">
                  {l.bodyweight ? (
                    <>
                      <span className="num text-lg text-fg">{s.reps}</span>
                      <span className="ml-1 text-sm text-fg-muted">{s.reps === 1 ? 'repetição' : 'repetições'}</span>
                    </>
                  ) : (
                    <>
                      <span className="num text-lg text-fg">{fmtKg(s.weight_kg)}</span>
                      <span className="ml-1 text-sm text-fg-muted">kg × {s.reps}</span>
                    </>
                  )}
                </span>
                <span className="shrink-0 text-sm text-fg-muted">
                  Sobraram {s.rir}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
