import { CalendarX2, Check, ChevronRight, CloudCheck, CloudOff, Minus, Moon, Play, Scale, TrendingDown, TrendingUp, Undo2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import Flame from '../components/Flame'
import LevelBadge from '../components/LevelBadge'
import XpBar from '../components/XpBar'
import { nowIso } from '../data/ids'
import type { Store } from '../data/store'
import { useStoreState } from '../data/useStore'
import { mondayOf } from '../domain/dates'
import { fmtKg, fmtSigned } from '../domain/format'
import { suggestedWorkout } from '../domain/prescription'
import { summary } from '../domain/summary'
import { movingAverage7, rateStatus, weeklyRate } from '../domain/weight'
import {
  activeSkipDays,
  compensatedDay,
  compensationFor,
  freeSkipsLeft,
  isTrainingDay,
  planWeek,
  qualifyingDays,
  SKIP_PENALTY_XP,
  type DayState,
} from '../domain/streak'
import type { Skip } from '../domain/types'

const WEEKDAYS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
const DAY_LABEL: Record<DayState, string> = {
  done: 'concluído',
  rest: 'descanso',
  missed: 'perdido',
  pending: 'hoje',
  skipped: 'pulado com justificativa',
  future: 'a cumprir',
}
const WEEKDAY_FMT = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' })
const weekdayName = (day: string) => WEEKDAY_FMT.format(new Date(`${day}T12:00:00Z`))
/** Shortest justification the API accepts (after trimming). */
const REASON_MIN = 3
const REASON_MAX = 300
const RATE_LABEL = {
  below: ['Abaixo da meta', 'text-warn', 'bg-warn/10 border-warn/25'],
  on_target: ['Dentro da meta', 'text-good', 'bg-good/10 border-good/25'],
  above: ['Acima da meta', 'text-warn', 'bg-warn/10 border-warn/25'],
} as const

const DATE_FMT = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

function DayToken({ state, letter }: { state: DayState; letter: string }) {
  const base = 'relative grid place-items-center w-9 h-9 rounded-full'
  switch (state) {
    case 'done':
      return (
        <span
          className={`${base} text-accent-ink`}
          style={{
            background: 'radial-gradient(circle at 35% 30%, rgb(var(--accent-hi)), rgb(var(--accent)) 70%)',
            boxShadow: '0 0 14px rgb(var(--accent) / 0.5), inset 0 1px 0 rgb(255 255 255 / 0.35)',
          }}
        >
          <Check size={18} strokeWidth={3} />
        </span>
      )
    case 'missed':
      return (
        <span className={`${base} bg-bad/15 text-bad border border-bad/40`}>
          <X size={16} strokeWidth={3} />
        </span>
      )
    case 'rest':
      return (
        <span className={`${base} bg-surface-3/70 text-fg-muted`}>
          <Moon size={15} strokeWidth={2.25} />
        </span>
      )
    case 'skipped':
      return (
        <span className={`${base} bg-warn/10 text-warn border border-warn/35`}>
          <CalendarX2 size={15} strokeWidth={2.25} />
        </span>
      )
    case 'pending':
      return (
        <span className={`${base} animate-halo border-2 border-accent text-accent`}>
          <span className="w-2 h-2 rounded-full bg-accent" />
        </span>
      )
    default:
      return <span className={`${base} border border-dashed border-line/15 text-fg-faint text-xs font-semibold`}>{letter}</span>
  }
}

function SkipForm({
  today,
  skips,
  done,
  freeLeft,
  onCancel,
  onConfirm,
}: {
  today: string
  skips: Skip[]
  done: ReadonlySet<string>
  freeLeft: number
  onCancel: () => void
  onConfirm: (reason: string) => Promise<void>
}) {
  const [reason, setReason] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const makeUp = compensationFor(today, skips, done)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const r = reason.trim()
    if (r.length < REASON_MIN) return setErro('Informe a justificativa (mínimo de 3 caracteres).')
    setErro(null)
    setBusy(true)
    try {
      await onConfirm(r)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate aria-labelledby="skip-title" className="card mt-2 space-y-3 p-4 animate-enter">
      <div>
        <div id="skip-title" className="font-semibold">Pular o treino de hoje</div>
        <p className="mt-0.5 text-sm text-fg-muted">
          A sequência continua, mas o dia não soma.{' '}
          {makeUp
            ? `${weekdayName(makeUp).replace(/^./, (c) => c.toUpperCase())} passa a ser dia de treino para repor.`
            : 'Não há dia de descanso restante nesta semana para repor.'}
        </p>
      </div>
      <label className="block">
        <span className="eyebrow mb-1.5 block px-1">Justificativa</span>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={REASON_MAX}
          rows={3}
          autoFocus
          aria-invalid={erro !== null}
          className="field block min-h-[96px] resize-none px-3.5 py-3 text-base"
          placeholder="Motivo para não treinar hoje"
        />
      </label>
      {freeLeft === 0 && (
        <p className="rounded-xl bg-warn/10 border border-warn/25 px-3 py-2 text-sm text-warn">
          Este pulo custará {SKIP_PENALTY_XP} XP e 1 dia da sequência.
        </p>
      )}
      {erro && (
        <p role="alert" className="rounded-xl bg-bad/10 border border-bad/25 px-3 py-2 text-sm text-bad">
          {erro}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className="btn btn-secondary text-sm">
          Cancelar
        </button>
        <button type="submit" disabled={busy} className="btn btn-primary text-sm">
          Confirmar
        </button>
      </div>
    </form>
  )
}

interface Props {
  store: Store
  today: string
  onStart: (workoutId: string) => void
  onWeight: () => void
  onPick: () => void
}

export default function Home({ store, today, onStart, onWeight, onPick }: Props) {
  const state = useStoreState(store)
  const [skipping, setSkipping] = useState(false)
  const sum = summary(state.sessions, state.sets, today, state.skips)
  const done = qualifyingDays(state.sessions, state.sets)
  const suggested = state.plan ? suggestedWorkout(state.plan, today, state.skips, done) : null
  const weekPlan = planWeek(mondayOf(today), activeSkipDays(state.skips), done)
  const todaySkip = state.skips.find((s) => s.day === today && !s.deleted)
  const skippedToday = weekPlan.skipped.has(today) ? todaySkip : undefined
  const canSkip = isTrainingDay(today, weekPlan) && !done.has(today) && !todaySkip
  const freeLeft = freeSkipsLeft(today, state.skips, done)
  const makingUp = compensatedDay(today, state.skips, done)

  function writeSkip(s: Skip) {
    return store.write({ path: `/skips/${s.day}`, entity: 'skip', body: s })
  }
  const todayWeight = state.weights.find((w) => w.day === today && !w.deleted)
  const avg = movingAverage7(state.weights, today)
  const rate = weeklyRate(state.weights, today)
  const pending = store.pending().length
  const title = sum.unlocks.titles[sum.unlocks.titles.length - 1]
  const lit = sum.streak.count > 0
  const syncText = pending === 0 ? 'Sincronizado' : `${pending} ${pending === 1 ? 'registro aguardando' : 'registros aguardando'} conexão`
  const status = rate !== null ? RATE_LABEL[rateStatus(rate)] : null
  const RateIcon = rate === null ? Minus : rate > 0.005 ? TrendingUp : rate < -0.005 ? TrendingDown : Minus

  return (
    <div className="space-y-4 stagger">
      <header className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <div className="eyebrow">{DATE_FMT.format(new Date(`${today}T12:00:00Z`))}</div>
          <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">Início</h1>
        </div>
        <span
          className={`chip mt-1 border ${pending === 0 ? 'border-line/[0.08] bg-surface-2/70 text-fg-muted' : 'border-warn/30 bg-warn/10 text-warn'}`}
          role="status"
          aria-label={syncText}
          title={syncText}
        >
          {pending === 0 ? <CloudCheck size={14} strokeWidth={2.25} /> : <CloudOff size={14} strokeWidth={2.25} />}
          {pending === 0 ? 'Sincronizado' : `${pending} ${pending === 1 ? 'pendente' : 'pendentes'}`}
        </span>
      </header>

      <section className="card-hero p-5" aria-label="Sequência">
        <div className="flex items-center gap-5">
          <Flame size={68} lit={lit} />
          <div className="min-w-0">
            <div className={`num text-[76px] ${lit ? 'text-fg' : 'text-fg-muted'}`} style={lit ? { textShadow: '0 0 28px rgb(var(--accent) / 0.35)' } : undefined}>
              {sum.streak.count}
            </div>
            <div className="mt-1 text-sm font-medium text-fg-muted">{sum.streak.count === 1 ? 'dia de sequência' : 'dias de sequência'}</div>
          </div>
        </div>
        <ol className="mt-5 grid grid-cols-7 gap-1 rounded-2xl bg-canvas/45 border border-line/[0.05] px-2 py-3" aria-label="Semana atual">
          {sum.streak.week.map((d, i) => (
            <li key={d.day} className="flex flex-col items-center gap-1.5" aria-label={`${WEEKDAYS[i]} ${DAY_LABEL[d.state]}`}>
              <span className={`text-[10px] font-semibold ${d.state === 'pending' ? 'text-accent' : 'text-fg-faint'}`} aria-hidden>
                {WEEKDAYS[i]}
              </span>
              <DayToken state={d.state} letter={WEEKDAYS[i]} />
            </li>
          ))}
        </ol>
      </section>

      {skippedToday ? (
        <div className="space-y-1">
          <section className="card border border-warn/25 p-4" aria-label="Treino de hoje pulado">
            <div className="flex items-start gap-4">
              <span className="grid place-items-center w-12 h-12 rounded-2xl bg-warn/10 border border-warn/30 text-warn shrink-0">
                <CalendarX2 size={22} strokeWidth={2} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold">Treino de hoje pulado</div>
                <p className="mt-0.5 break-words text-sm text-fg-muted">{skippedToday.reason}</p>
                {weekPlan.penalized.has(today) && (
                  <p className="mt-1.5 text-xs text-warn">Este pulo custou {SKIP_PENALTY_XP} XP e 1 dia da sequência.</p>
                )}
              </div>
              <button
                onClick={() => void writeSkip({ ...skippedToday, deleted: true, updated_at: nowIso() })}
                className="btn btn-secondary shrink-0 !min-h-[40px] h-10 rounded-full px-3 text-xs"
              >
                <Undo2 size={15} strokeWidth={2.25} />
                Desfazer
              </button>
            </div>
          </section>
          <button onClick={onPick} className="btn btn-ghost w-full text-sm">
            Escolher outro treino
          </button>
        </div>
      ) : suggested ? (
        <div className="space-y-1">
          <button
            onClick={() => onStart(suggested.id)}
            className="btn btn-primary w-full justify-between rounded-[22px] px-5 py-4 text-left"
            aria-label={`Começar: ${suggested.name}`}
          >
            <span className="min-w-0">
              <span className="block text-[11px] font-bold uppercase tracking-[0.16em] opacity-70">
                {makingUp ? `Começar · reposição de ${weekdayName(makingUp)}` : 'Começar'}
              </span>
              <span className="block truncate text-xl font-bold tracking-tight">{suggested.name}</span>
            </span>
            <span className="grid place-items-center w-12 h-12 rounded-full bg-accent-ink/90 text-accent shrink-0" style={{ boxShadow: '0 4px 14px rgb(0 0 0 / 0.3)' }}>
              <Play size={20} strokeWidth={2.5} fill="currentColor" className="ml-0.5" />
            </span>
          </button>
          {skipping ? (
            <SkipForm
              today={today}
              skips={state.skips}
              done={done}
              freeLeft={freeLeft}
              onCancel={() => setSkipping(false)}
              onConfirm={async (reason) => {
                await writeSkip({ day: today, reason, updated_at: nowIso(), deleted: false })
                setSkipping(false)
              }}
            />
          ) : (
            <>
              <div className={`grid gap-1 ${canSkip ? 'grid-cols-2' : 'grid-cols-1'}`}>
                <button onClick={onPick} className="btn btn-ghost w-full text-sm">
                  Escolher outro treino
                </button>
                {canSkip && (
                  <button onClick={() => setSkipping(true)} className="btn btn-ghost w-full text-sm">
                    <CalendarX2 size={16} strokeWidth={2.25} />
                    Pular o treino de hoje
                  </button>
                )}
              </div>
              {canSkip && (
                <p className="text-center text-xs text-fg-faint">
                  {freeLeft === 0
                    ? 'Não restam pulos sem penalidade nesta semana'
                    : freeLeft === 1
                      ? 'Resta 1 pulo sem penalidade nesta semana'
                      : `Restam ${freeLeft} pulos sem penalidade nesta semana`}
                </p>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-1">
          <div className="card flex items-center gap-4 p-4">
            <span className="grid place-items-center w-12 h-12 rounded-2xl bg-surface-3/70 text-fg-muted shrink-0">
              <Moon size={22} strokeWidth={2} />
            </span>
            <div>
              <div className="font-semibold">Descanso</div>
              <div className="text-sm text-fg-muted">A recuperação mantém a sequência hoje.</div>
            </div>
          </div>
          <button onClick={onPick} className="btn btn-ghost w-full text-sm">
            Escolher outro treino
          </button>
        </div>
      )}

      <section className="card p-4" aria-label="Nível">
        <div className="flex items-center gap-4">
          <LevelBadge level={sum.level} size={58} />
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <span className="eyebrow">Nível {sum.level}</span>
              <span className="text-xs font-semibold text-fg-muted">{sum.xp} XP</span>
            </div>
            <div className="truncate text-lg font-bold tracking-tight">{title}</div>
            <div className="mt-2">
              <XpBar progress={sum.progress} label="Progresso para o próximo nível" />
            </div>
            <div className="mt-1.5 text-xs text-fg-faint">{sum.toNext} XP para o próximo nível</div>
          </div>
        </div>
      </section>

      <button onClick={onWeight} className="card block w-full p-4 text-left transition-transform active:scale-[0.99]">
        <div className="flex items-center justify-between">
          <span className="eyebrow flex items-center gap-1.5">
            <Scale size={13} strokeWidth={2.25} />
            Peso de hoje
          </span>
          <span className="flex items-center gap-0.5 text-sm font-semibold text-accent">
            {todayWeight ? 'Editar' : 'Registrar'}
            <ChevronRight size={16} strokeWidth={2.5} />
          </span>
        </div>
        <div className="mt-3 flex items-end justify-between gap-4">
          <div className="flex items-baseline gap-1.5">
            <span className={`num text-[52px] ${todayWeight ? 'text-fg' : 'text-fg-faint'}`}>{todayWeight ? fmtKg(todayWeight.kg) : '—'}</span>
            {todayWeight && <span className="text-base font-semibold text-fg-muted">kg</span>}
          </div>
          <div className="text-right pb-1">
            <div className="text-[11px] text-fg-faint">Média de 7 dias</div>
            <div className="num text-2xl text-fg">
              {avg !== null ? fmtKg(avg) : '—'}
              {avg !== null && <span className="ml-1 text-sm font-semibold text-fg-muted" style={{ fontFamily: 'inherit' }}>kg</span>}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {rate !== null && status && (
            <span className={`chip border ${status[2]} ${status[1]}`}>
              <RateIcon size={14} strokeWidth={2.5} />
              {fmtSigned(rate, 2)} kg por semana · {status[0]}
            </span>
          )}
          <span className="text-xs text-fg-faint">Meta: 0,25–0,50 kg por semana</span>
        </div>
      </button>
    </div>
  )
}
