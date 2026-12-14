import { ArrowLeftRight, CalendarX2, Clock, Dumbbell, Flag, Layers, ListMinus, ListPlus, Plus, Trash2, TriangleAlert, Undo2, X } from 'lucide-react'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import Achievement from '../components/Achievement'
import BackButton from '../components/BackButton'
import ExerciseCard from '../components/ExerciseCard'
import ExercisePicker from '../components/ExercisePicker'
import Flame from '../components/Flame'
import RestBar from '../components/RestBar'
import SetRow, { type SetValues } from '../components/SetRow'
import { newId, nowIso } from '../data/ids'
import { writeLayout, writeWorkoutList } from '../data/planOps'
import type { Store } from '../data/store'
import { useStoreState } from '../data/useStore'
import { localDay } from '../domain/dates'
import { fmtKg } from '../domain/format'
import {
  afterRemoval,
  append,
  defaultExtra,
  layoutOf,
  prescribedSets,
  removeAt,
  replaceAt,
  slotsFor,
  withExtra,
  withExtraExercise,
  withoutExtra,
  withSkip,
  withSwap,
  type Slot,
} from '../domain/layout'
import { summary } from '../domain/summary'
import { firstGymDay, weekIndex } from '../domain/prescription'
import { shouldIncrease } from '../domain/progression'
import { isRecord, lastPerformance } from '../domain/records'
import type { Exercise, SessionLayout, SetEntry, WorkoutExercise } from '../domain/types'
import { cancelRest, startRest } from '../native/restTimer'
import type { RuleKey } from '../domain/sources'

interface Highlight {
  record: boolean
  nextKg: number | null
}

type PickerState = null | { mode: 'swap'; slot: Slot } | { mode: 'add' }
type Prompt = null | { kind: 'remove'; slotKey: string } | { kind: 'scope'; slotKey: string; exerciseId: string }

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

const menuItem = 'flex w-full items-center gap-3 px-3.5 min-h-[48px] text-left text-sm font-medium active:bg-surface-3/40'

export default function Workout({ store, sessionId, today, onSource, onFinish, onDone, onDiscard }: Props) {
  const state = useStoreState(store)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [extra, setExtra] = useState<Record<string, number>>({})
  const [hl, setHl] = useState<Record<string, Highlight>>({})
  const [finished, setFinished] = useState(false)
  const [fresh, setFresh] = useState<string | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const [prompt, setPrompt] = useState<Prompt>(null)
  const [picker, setPicker] = useState<PickerState>(null)
  const [justAdded, setJustAdded] = useState<string | null>(null)
  const [dirty, setDirty] = useState<Record<string, true>>({})

  const markDirty = useCallback((key: string, d: boolean) => {
    setDirty((prev) => {
      if (d === Boolean(prev[key])) return prev
      const next = { ...prev }
      if (d) next[key] = true
      else delete next[key]
      return next
    })
  }, [])

  const plan = state.plan
  const session = state.sessions.find((s) => s.id === sessionId)
  const workout = plan?.workouts.find((w) => w.id === session?.workout_id)
  const layout = useMemo(() => (session ? layoutOf(session) : null), [session])
  const slots = useMemo(() => (workout && layout ? slotsFor(workout, layout) : []), [workout, layout])
  if (!plan || !session || !workout || !layout) return <div className="card p-6 text-center text-fg-muted">Treino não encontrado.</div>

  const week = weekIndex(today, firstGymDay(state.sessions))
  const exById = new Map(plan.exercises.map((e) => [e.id, e]))
  const mine = state.sets.filter((s) => s.session_id === sessionId)
  const prior = state.sets.filter((s) => s.session_id !== sessionId)
  const inUse = new Set(slots.map((s) => s.exerciseId))
  const loggedFor = (exId: string) => mine.filter((s) => s.exercise_id === exId && !s.deleted)

  function writeSet(s: SetEntry) {
    return store.write({ path: `/sets/${s.id}`, body: s, entity: 'set' })
  }

  const updateLayout = (fn: (l: SessionLayout) => SessionLayout) => writeLayout(store, sessionId, fn)

  function closePanels() {
    setMenu(null)
    setPrompt(null)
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
    setConfirmFinish(false)
    onFinish?.()
    await cancelRest()
    const cur = store.state().sessions.find((s) => s.id === sessionId) ?? session!
    await store.write({
      path: `/sessions/${cur.id}`,
      body: { ...cur, finished_at: nowIso(), updated_at: nowIso() },
      entity: 'session',
    })
    setFinished(true)
  }

  // ── Layout and plan edits ──────────────────────────────────────────────

  async function pick(ex: Exercise) {
    const p = picker
    setPicker(null)
    if (!p) return
    if (p.mode === 'add') {
      await updateLayout((l) => withExtra(l, defaultExtra(ex)))
      setJustAdded(ex.id)
      return
    }
    if (p.slot.source === 'extra') {
      await updateLayout((l) => withExtraExercise(l, p.slot.position, ex.id))
      return
    }
    setPrompt({ kind: 'scope', slotKey: p.slot.key, exerciseId: ex.id })
  }

  async function swapToday(slot: Slot, exerciseId: string | null) {
    closePanels()
    await updateLayout((l) => withSwap(l, slot.position, exerciseId === slot.baseId ? null : exerciseId))
  }

  async function swapInPlan(slot: Slot, exerciseId: string) {
    closePanels()
    await writeWorkoutList(store, workout!.id, replaceAt(workout!.exercises, slot.position, exerciseId))
    await updateLayout((l) => withSwap(l, slot.position, null))
  }

  async function skip(slot: Slot, on: boolean) {
    closePanels()
    await updateLayout((l) => withSkip(l, slot.position, on))
  }

  /** Drops the position from the plan; if sets were logged today, the exercise stays on screen as today's extra. */
  async function removeFromPlan(slot: Slot) {
    closePanels()
    const list = workout!.exercises
    await writeWorkoutList(store, workout!.id, removeAt(list, slot.position))
    const keep = loggedFor(slot.exerciseId).length > 0
    await updateLayout((l) => {
      const next = afterRemoval(l, slot.position, list)
      return keep
        ? withExtra(next, { exercise_id: slot.exerciseId, full_sets: prescribedSets({ ...slot, skipped: false }, week), rep_min: slot.we.rep_min, rep_max: slot.we.rep_max })
        : next
    })
  }

  async function extraToPlan(slot: Slot) {
    closePanels()
    if (justAdded === slot.exerciseId) setJustAdded(null)
    const x = layout!.extras[slot.position]
    if (!x) return
    await writeWorkoutList(store, workout!.id, append(workout!.exercises, x))
    await updateLayout((l) => withoutExtra(l, slot.position))
  }

  async function removeExtra(slot: Slot) {
    closePanels()
    if (justAdded === slot.exerciseId) setJustAdded(null)
    await updateLayout((l) => withoutExtra(l, slot.position))
  }

  if (finished || session.finished_at) {
    const live = mine.filter((s) => !s.deleted)
    const volume = live.reduce((a, s) => a + s.weight_kg * s.reps, 0)
    const end = session.finished_at ? Date.parse(session.finished_at) : Date.now()
    const minutes = Math.max(1, Math.round((end - Date.parse(session.started_at)) / 60000))
    const count = summary(state.sessions, state.sets, today, state.skips).streak.count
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

  const totalSets = slots.reduce((a, s) => a + (exById.has(s.exerciseId) ? prescribedSets(s, week) : 0), 0)
  const doneSets = mine.filter((s) => !s.deleted).length
  const pct = totalSets ? Math.min(100, Math.round((doneSets / totalSets) * 100)) : 0
  const unsaved = Object.keys(dirty).length

  let order = 0
  const seen = new Map<string, number>()

  function panelFor(slot: Slot, ex: Exercise, hasSets: boolean): ReactNode {
    if (prompt?.slotKey === slot.key && prompt.kind === 'scope') {
      const target = exById.get(prompt.exerciseId)
      return (
        <div role="alertdialog" aria-labelledby={`scope-${slot.key}`} className="rounded-2xl border border-accent/25 bg-accent/[0.06] p-3 animate-enter">
          <div id={`scope-${slot.key}`} className="text-sm font-semibold">Trocar por {target?.name ?? 'exercício'}</div>
          <p className="mt-0.5 text-xs text-fg-muted">Aplicar a troca somente neste treino ou também no plano? As séries e repetições do exercício são mantidas.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={() => void swapToday(slot, prompt.exerciseId)} className="btn btn-secondary text-sm">
              Somente hoje
            </button>
            <button onClick={() => void swapInPlan(slot, prompt.exerciseId)} className="btn btn-primary text-sm">
              Também no plano
            </button>
          </div>
          <button onClick={() => setPrompt(null)} className="btn btn-ghost mt-1 w-full !min-h-[40px] text-sm">
            Cancelar
          </button>
        </div>
      )
    }
    if (prompt?.slotKey === slot.key && prompt.kind === 'remove') {
      return (
        <div role="alertdialog" aria-labelledby={`remove-${slot.key}`} className="rounded-2xl border border-bad/25 bg-bad/[0.05] p-3 animate-enter">
          <div id={`remove-${slot.key}`} className="text-sm font-semibold">Remover {ex.name} do plano?</div>
          <p className="mt-0.5 text-xs text-fg-muted">
            O exercício deixa de fazer parte do treino {workout!.name}. As séries já registradas são mantidas.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={() => setPrompt(null)} className="btn btn-secondary text-sm">
              Cancelar
            </button>
            <button onClick={() => void removeFromPlan(slot)} className="btn border border-bad/30 bg-bad/10 text-sm font-semibold text-bad">
              <Trash2 size={16} strokeWidth={2.25} />
              Remover
            </button>
          </div>
        </div>
      )
    }
    if (menu === slot.key) {
      return (
        <div role="menu" aria-label={`Opções de ${ex.name}`} className="well overflow-hidden divide-y divide-line/[0.06] animate-enter">
          <button role="menuitem" className={menuItem} onClick={() => { setMenu(null); setPicker({ mode: 'swap', slot }) }}>
            <ArrowLeftRight size={17} strokeWidth={2.25} className="text-accent" />
            Trocar exercício
          </button>
          {slot.source === 'plan' ? (
            <>
              <button role="menuitem" className={menuItem} onClick={() => void skip(slot, true)}>
                <CalendarX2 size={17} strokeWidth={2.25} className="text-accent" />
                Pular hoje
              </button>
              <button role="menuitem" className={`${menuItem} text-bad`} onClick={() => { setMenu(null); setPrompt({ kind: 'remove', slotKey: slot.key }) }}>
                <ListMinus size={17} strokeWidth={2.25} />
                Remover do plano
              </button>
            </>
          ) : (
            <>
              <button role="menuitem" className={menuItem} onClick={() => void extraToPlan(slot)}>
                <ListPlus size={17} strokeWidth={2.25} className="text-accent" />
                Adicionar ao plano
              </button>
              {!hasSets && (
                <button role="menuitem" className={`${menuItem} text-bad`} onClick={() => void removeExtra(slot)}>
                  <X size={17} strokeWidth={2.25} />
                  Remover deste treino
                </button>
              )}
            </>
          )}
        </div>
      )
    }
    if (slot.source === 'extra' && justAdded === slot.exerciseId) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl border border-line/[0.08] bg-surface-3/40 px-3 py-2.5 animate-enter">
          <p className="text-sm text-fg-muted">Adicionado somente a este treino.</p>
          <button
            onClick={() => void extraToPlan(slot)}
            className="btn !min-h-[36px] h-9 rounded-full border border-accent/40 bg-accent/10 px-3 text-xs text-accent"
          >
            <ListPlus size={14} strokeWidth={2.25} />
            Adicionar também ao plano
          </button>
        </div>
      )
    }
    return null
  }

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
      {slots.map((slot) => {
        const ex = exById.get(slot.exerciseId)
        if (!ex) return null
        const dup = seen.get(ex.id) ?? 0
        seen.set(ex.id, dup + 1)
        const cardKey = dup ? `ex:${ex.id}:${dup}` : `ex:${ex.id}`

        if (slot.skipped) {
          return (
            <section key={`skip:${slot.position}`} className="card flex items-center gap-3 px-4 py-3">
              <span className="grid place-items-center w-9 h-9 shrink-0 rounded-xl bg-surface-3/70 border border-line/[0.06] text-fg-faint" aria-hidden>
                <CalendarX2 size={17} strokeWidth={2.25} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block truncate text-sm font-semibold text-fg-muted">{ex.name}</span>
                <span className="block text-xs text-fg-faint">Pulado hoje</span>
              </span>
              <button onClick={() => void skip(slot, false)} className="btn btn-secondary shrink-0 !min-h-[40px] h-10 rounded-full px-3 text-xs">
                <Undo2 size={15} strokeWidth={2.25} />
                Desfazer
              </button>
            </section>
          )
        }

        order += 1
        const baseEx = exById.get(slot.baseId)
        const subEx = slot.source === 'plan' && baseEx?.substitute_id ? exById.get(baseEx.substitute_id) : undefined
        const substituted = slot.source === 'plan' && slot.exerciseId !== slot.baseId
        const quickSub =
          substituted
            ? () => void swapToday(slot, null)
            : subEx && !inUse.has(subEx.id)
              ? () => void swapToday(slot, subEx.id)
              : undefined
        const n = prescribedSets(slot, week)
        const last = lastPerformance(prior, ex.id)
        const exSets = loggedFor(ex.id)
        const rows = Math.max(n + (extra[cardKey] ?? 0), ...exSets.map((s) => s.position))
        const lastKg = exSets.length ? exSets[exSets.length - 1].weight_kg : last[0]?.weight_kg
        const h = hl[ex.id]
        return (
          <ExerciseCard
            key={cardKey}
            exercise={ex}
            we={slot.we}
            sets={n}
            last={last}
            order={order}
            done={exSets.length}
            onSubstitute={quickSub}
            substituted={substituted}
            onOptions={() => {
              setPrompt(null)
              setMenu((m) => (m === slot.key ? null : slot.key))
            }}
            optionsOpen={menu === slot.key}
            tag={slot.source === 'extra' ? 'Extra deste treino' : substituted ? `No lugar de ${baseEx?.name ?? 'outro exercício'}` : undefined}
            panel={panelFor(slot, ex, exSets.length > 0)}
          >
            <div className="space-y-2">
              {Array.from({ length: rows }, (_, i) => {
                const pos = i + 1
                const saved = exSets.find((s) => s.position === pos)
                const rowKey = `${ex.id}-${pos}`
                return (
                  <SetRow
                    key={`${rowKey}-${saved?.id ?? 'new'}`}
                    index={pos}
                    saved={saved}
                    fresh={saved !== undefined && saved.id === fresh}
                    defaultKg={lastKg !== undefined ? String(lastKg).replace('.', ',') : ''}
                    bodyweight={ex.bodyweight}
                    unilateral={ex.unilateral}
                    onSave={(v) => void save(ex.id, pos, saved, v, ex.rest_seconds, slot.we, n)}
                    onDelete={saved ? () => void remove(saved) : undefined}
                    onDirtyChange={(d) => markDirty(rowKey, d)}
                  />
                )
              })}
            </div>
            <button
              onClick={() => setExtra((e) => ({ ...e, [cardKey]: (e[cardKey] ?? 0) + 1 }))}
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
      <button
        onClick={() => {
          closePanels()
          setPicker({ mode: 'add' })
        }}
        className="btn w-full h-14 rounded-[22px] border border-dashed border-line/15 text-sm font-semibold text-fg-muted"
      >
        <Plus size={17} strokeWidth={2.5} />
        Adicionar exercício
      </button>
      {confirmFinish && unsaved > 0 ? (
        <div role="alertdialog" aria-labelledby="finish-title" className="card border border-warn/30 p-4 animate-enter">
          <div id="finish-title" className="flex items-center gap-2 font-semibold">
            <TriangleAlert size={17} strokeWidth={2.25} className="text-warn" />
            Séries não salvas
          </div>
          <p className="mt-1 text-sm text-fg-muted">Há {unsaved} série(s) preenchida(s) e não salva(s).</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={() => setConfirmFinish(false)} className="btn btn-secondary text-sm">
              Voltar ao treino
            </button>
            <button onClick={() => void finish()} className="btn border border-warn/30 bg-warn/10 text-sm font-semibold text-warn">
              Finalizar assim mesmo
            </button>
          </div>
        </div>
      ) : (
        <button onClick={() => (unsaved > 0 ? setConfirmFinish(true) : void finish())} className="btn btn-primary w-full h-14 text-lg">
          <Flag size={19} strokeWidth={2.5} />
          Finalizar treino
        </button>
      )}
      <RestBar />
      {picker && (
        <ExercisePicker
          store={store}
          title={picker.mode === 'add' ? 'Adicionar exercício' : 'Trocar exercício'}
          replacing={picker.mode === 'swap' ? exById.get(picker.slot.exerciseId) ?? null : null}
          exclude={inUse}
          onSelect={(ex) => void pick(ex)}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  )
}
