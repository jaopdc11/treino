import { Clock, Dumbbell, Flag, Layers, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import Achievement from '../components/Achievement'
import BackButton from '../components/BackButton'
import ExerciseCard from '../components/ExerciseCard'
import Flame from '../components/Flame'
import RestBar from '../components/RestBar'
import SetRow, { type SetValues } from '../components/SetRow'
import { newId, nowIso } from '../data/ids'
import type { Store } from '../data/store'
import { useStoreState } from '../data/useStore'
import { localDay } from '../domain/dates'
import { fmtKg } from '../domain/format'
import { summary } from '../domain/summary'
import { setsFor, firstGymDay, weekIndex } from '../domain/prescription'
import { shouldIncrease } from '../domain/progression'
import { isRecord, lastPerformance } from '../domain/records'
import type { SetEntry, WorkoutExercise } from '../domain/types'
import { cancelRest, startRest } from '../native/restTimer'
import type { RuleKey } from '../domain/sources'

interface Highlight {
  record: boolean
  nextKg: number | null
}

interface Props {
  store: Store
  sessionId: string
  today: string
  onSource: (rule: RuleKey) => void
  /** Called before the session is marked finished, so the parent keeps this screen up for the finish view. */
  onFinish?: () => void
  onDone: () => void
  /** Called after an unfinished session was discarded, so the parent can go back to the picker. */
  onDiscard: () => void
}

export default function Workout({ store, sessionId, today, onSource, onFinish, onDone, onDiscard }: Props) {
  const state = useStoreState(store)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [subs, setSubs] = useState<Record<number, boolean>>({})
  const [extra, setExtra] = useState<Record<number, number>>({})
  const [hl, setHl] = useState<Record<string, Highlight>>({})
  const [finished, setFinished] = useState(false)
  const [fresh, setFresh] = useState<string | null>(null)

  const plan = state.plan
  const session = state.sessions.find((s) => s.id === sessionId)
  const workout = plan?.workouts.find((w) => w.id === session?.workout_id)
  if (!plan || !session || !workout) return <div className="card p-6 text-center text-fg-muted">Treino não encontrado.</div>

  const week = weekIndex(today, firstGymDay(state.sessions))
  const exById = new Map(plan.exercises.map((e) => [e.id, e]))
  const mine = state.sets.filter((s) => s.session_id === sessionId)
  const prior = state.sets.filter((s) => s.session_id !== sessionId)

  function writeSet(s: SetEntry) {
    return store.write({ path: `/sets/${s.id}`, body: s, entity: 'set' })
  }

  async function save(exId: string, position: number, existing: SetEntry | undefined, v: SetValues, restSeconds: number, we: WorkoutExercise, n: number) {
    const now = nowIso()
    const entry: SetEntry = existing
      ? { ...existing, ...v, updated_at: now }
      : {
          id: newId(),
          session_id: sessionId,
          exercise_id: exId,
          position,
          ...v,
          created_at: now,
          updated_at: now,
          deleted: false,
        }
    setFresh(entry.id)
    await writeSet(entry)
    const ex = exById.get(exId)!
    const all = [...mine.filter((s) => s.exercise_id === exId && s.id !== entry.id), entry]
    // Same rule as the records count: beat every earlier set of the exercise, this session included.
    const earlier = state.sets.filter(
      (s) => s.exercise_id === exId && Date.parse(s.created_at) < Date.parse(entry.created_at),
    )
    const rec = isRecord(earlier, entry)
    const inc = shouldIncrease(ex, we, n, all)
    setHl((h) => ({ ...h, [exId]: { record: rec, nextKg: inc.increase ? inc.nextKg : null } }))
    void startRest(restSeconds)
  }

  async function remove(s: SetEntry) {
    await writeSet({ ...s, deleted: true, updated_at: nowIso() })
  }

  /** Undoes a started session: soft-deletes it and its sets, so it never counts for streak, XP or week. */
  async function discard() {
    await cancelRest()
    const now = nowIso()
    for (const s of mine.filter((x) => !x.deleted)) await writeSet({ ...s, deleted: true, updated_at: now })
    await store.write({
      path: `/sessions/${session!.id}`,
      body: { ...session!, deleted: true, updated_at: now },
      entity: 'session',
    })
    onDiscard()
  }

  async function finish() {
    onFinish?.()
    await cancelRest()
    await store.write({
      path: `/sessions/${session!.id}`,
      body: { ...session!, finished_at: nowIso(), updated_at: nowIso() },
      entity: 'session',
    })
    setFinished(true)
  }

  if (finished || session.finished_at) {
    const live = mine.filter((s) => !s.deleted)
    const volume = live.reduce((a, s) => a + s.weight_kg * s.reps, 0)
    const end = session.finished_at ? Date.parse(session.finished_at) : Date.now()
    const minutes = Math.max(1, Math.round((end - Date.parse(session.started_at)) / 60000))
    const count = summary(state.sessions, state.sets, today).streak.count
    const stats: [typeof Layers, string, string][] = [
      [Layers, String(live.length), live.length === 1 ? 'série' : 'séries'],
      [Dumbbell, fmtKg(volume, 0), 'kg de volume'],
      [Clock, String(minutes), 'minutos'],
    ]
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center text-center">
        <div className="ambient !h-[560px]" aria-hidden />
        <Flame size={120} ignite />
        <div className="mt-4 flex items-baseline gap-2 animate-count">
          <span className="num text-[64px] text-fg" style={{ textShadow: '0 0 32px rgb(var(--accent) / 0.45)' }}>{count}</span>
          <span className="text-sm font-medium text-fg-muted">{count === 1 ? 'dia de sequência' : 'dias de sequência'}</span>
        </div>
        <h1 className="mt-4 text-[28px] font-bold tracking-tight animate-enter" style={{ animationDelay: '500ms' }}>Treino concluído</h1>
        <p className="mt-1 text-fg-muted animate-enter" style={{ animationDelay: '580ms' }}>Mais um dia da sequência garantido.</p>
        <ul className="mt-7 grid w-full grid-cols-3 gap-2.5 animate-enter" style={{ animationDelay: '680ms' }}>
          {stats.map(([Icon, value, label]) => (
            <li key={label} className="card px-2 py-3.5">
              <Icon size={16} strokeWidth={2.25} className="mx-auto text-accent" />
              <div className="num mt-2 text-[28px]">{value}</div>
              <div className="mt-1 text-[11px] text-fg-faint">{label}</div>
            </li>
          ))}
        </ul>
        <button onClick={onDone} className="btn btn-primary mt-7 w-full h-14 text-lg animate-enter" style={{ animationDelay: '780ms' }}>
          Continuar
        </button>
      </div>
    )
  }

  const started = localDay(session.started_at)

  const ordered = [...workout.exercises].sort((a, b) => a.position - b.position)
  const totalSets = ordered.reduce((a, we) => a + setsFor(we, week), 0)
  const doneSets = mine.filter((s) => !s.deleted).length
  const pct = totalSets ? Math.min(100, Math.round((doneSets / totalSets) * 100)) : 0

  return (
    <div className="space-y-4">
      <div>
        <BackButton onClick={() => (doneSets === 0 ? void discard() : setConfirmDiscard(true))} />
        {confirmDiscard && (
          <div role="alertdialog" aria-labelledby="discard-title" className="card mb-2 border border-bad/25 p-4 animate-enter">
            <div id="discard-title" className="font-semibold">Descartar este treino?</div>
            <p className="mt-1 text-sm text-fg-muted">
              {doneSets === 1 ? 'A série registrada será apagada' : `As ${doneSets} séries registradas serão apagadas`} e o treino não contará para a sequência.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={() => setConfirmDiscard(false)} className="btn btn-secondary text-sm">
                Continuar treino
              </button>
              <button onClick={() => void discard()} className="btn border border-bad/30 bg-bad/10 text-sm font-semibold text-bad">
                <Trash2 size={16} strokeWidth={2.25} />
                Descartar
              </button>
            </div>
          </div>
        )}
      </div>
      <header className="pt-1">
        <div className="eyebrow">Semana {week} · iniciado em {started.split('-').reverse().join('/')}</div>
        <div className="mt-0.5 flex items-end justify-between gap-3">
          <h1 className="text-[26px] font-bold leading-tight tracking-tight">{workout.name}</h1>
          <div className="pb-1 text-right shrink-0">
            <span className="num text-2xl text-fg">{doneSets}</span>
            <span className="num text-lg text-fg-faint">/{totalSets}</span>
            <span className="ml-1 text-xs text-fg-faint">séries</span>
          </div>
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-surface-3/70 overflow-hidden" role="progressbar" aria-label="Séries concluídas" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-700 ease-out"
            style={{ width: `${pct}%`, boxShadow: '0 0 10px rgb(var(--accent) / 0.6)' }}
          />
        </div>
      </header>
      {ordered.map((we, idx) => {
        const baseEx = exById.get(we.exercise_id)!
        const subEx = baseEx.substitute_id ? exById.get(baseEx.substitute_id) : undefined
        const ex = subs[we.position] && subEx ? subEx : baseEx
        const n = setsFor(we, week)
        const last = lastPerformance(prior, ex.id)
        const exSets = mine.filter((s) => s.exercise_id === ex.id && !s.deleted)
        const rows = Math.max(n + (extra[we.position] ?? 0), ...exSets.map((s) => s.position))
        const lastKg = exSets.length
          ? exSets[exSets.length - 1].weight_kg
          : last[0]?.weight_kg
        const h = hl[ex.id]
        return (
          <ExerciseCard
            key={we.position}
            exercise={ex}
            we={we}
            sets={n}
            last={last}
            order={idx + 1}
            done={exSets.length}
            onSubstitute={subEx ? () => setSubs((s) => ({ ...s, [we.position]: !s[we.position] })) : undefined}
            substituted={Boolean(subs[we.position])}
          >
            <div className="space-y-2">
              {Array.from({ length: rows }, (_, i) => {
                const pos = i + 1
                const saved = exSets.find((s) => s.position === pos)
                return (
                  <SetRow
                    key={`${ex.id}-${pos}-${saved?.id ?? 'new'}`}
                    index={pos}
                    saved={saved}
                    fresh={saved !== undefined && saved.id === fresh}
                    defaultKg={lastKg !== undefined ? String(lastKg).replace('.', ',') : ''}
                    bodyweight={ex.bodyweight}
                    onSave={(v) => void save(ex.id, pos, saved, v, ex.rest_seconds, we, n)}
                    onDelete={saved ? () => void remove(saved) : undefined}
                  />
                )
              })}
            </div>
            <button
              onClick={() => setExtra((e) => ({ ...e, [we.position]: (e[we.position] ?? 0) + 1 }))}
              className="btn w-full rounded-2xl border border-dashed border-line/15 text-sm font-medium text-fg-muted"
            >
              <Plus size={16} strokeWidth={2.25} />
              Adicionar série
            </button>
            {h?.record && (
              <Achievement kind="record" text="Novo recorde pessoal neste exercício." onSource={() => onSource('double_progression')} />
            )}
            {h?.nextKg != null && (
              <Achievement
                kind="raise"
                text={`Subir carga: próxima vez ${String(h.nextKg).replace('.', ',')} kg`}
                onSource={() => onSource('double_progression')}
              />
            )}
          </ExerciseCard>
        )
      })}
      <button onClick={() => void finish()} className="btn btn-primary w-full h-14 text-lg">
        <Flag size={19} strokeWidth={2.5} />
        Finalizar treino
      </button>
      <RestBar />
    </div>
  )
}
