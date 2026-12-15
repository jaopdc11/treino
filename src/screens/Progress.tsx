import { ArrowDownRight, ArrowUpRight, CalendarCheck, ChevronRight, Flame, History, MoveRight, Trophy, TriangleAlert } from 'lucide-react'
import { useId, useState } from 'react'
import BadgeGrid, { BADGE_TOTAL } from '../components/BadgeGrid'
import WrappedList from '../components/wrapped/WrappedList'
import type { Period } from '../domain/wrapped/types'
import type { Store } from '../data/store'
import { useStoreState } from '../data/useStore'
import { mondayOf } from '../domain/dates'
import { fmtKg, fmtSigned } from '../domain/format'
import { summary } from '../domain/summary'
import { performanceDrop } from '../domain/trend'
import type { SetEntry } from '../domain/types'
import { weeklyVolume } from '../domain/volume'
import { MUSCLE_PT } from '../domain/muscles'


/**
 * Horizontal bars: one hue (magnitude), 8 px thick, square at the baseline, 4 px rounded data end,
 * value labelled directly. Each row is focusable and lifts on press/focus.
 */
export function VolumeBars({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <ul className="space-y-1" aria-label="Séries semanais por músculo">
      {data.map((d, i) => {
        const v = fmtKg(d.value, d.value % 1 ? 1 : 0)
        return (
          <li
            key={d.label}
            tabIndex={0}
            title={`${d.label}: ${v} séries`}
            aria-label={`${d.label}: ${v} séries`}
            className="group -mx-2 rounded-xl px-2 py-1.5 outline-none transition-colors focus-visible:bg-surface-3/40 active:bg-surface-3/40"
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate text-fg">{d.label}</span>
              <span className="num shrink-0 text-base text-fg-muted group-focus-visible:text-fg">{v}</span>
            </div>
            <div className="mt-1.5 h-2 border-l border-line/20">
              <div
                className="grow-x h-2 bg-accent transition-[filter] group-active:brightness-125 group-focus-visible:brightness-125"
                style={{ width: `${(d.value / max) * 100}%`, borderRadius: '0 4px 4px 0', animationDelay: `${i * 40}ms` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * 2 px line over a 10% wash, 8 px end marker with a surface ring. Dragging or tapping scrubs:
 * a hairline snaps to the nearest session and `onScrub` reports its index (null on release).
 */
export function Sparkline({ values, label, onScrub }: { values: number[]; label: string; onScrub?: (i: number | null) => void }) {
  const id = useId().replace(/:/g, '')
  const [active, setActive] = useState<number | null>(null)
  const W = 132
  const H = 48
  const pad = 6
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => [
    pad + (i / Math.max(1, values.length - 1)) * (W - pad * 2),
    H - pad - ((v - min) / span) * (H - pad * 2),
  ])
  const line = pts.map((p) => p.join(',')).join(' ')
  const area = `${pad},${H} ${line} ${W - pad},${H}`
  const [lx, ly] = pts[pts.length - 1]
  const set = (i: number | null) => {
    setActive(i)
    onScrub?.(i)
  }
  function pick(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / Math.max(1, r.width)) * W
    let best = 0
    for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i][0] - x) < Math.abs(pts[best][0] - x)) best = i
    set(best)
  }
  const a = active !== null ? pts[active] : null
  return (
    <svg
      width={W}
      height={H}
      role="img"
      aria-label={label}
      className="shrink-0 touch-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId)
        pick(e)
      }}
      onPointerMove={(e) => {
        if (e.buttons || e.pointerType === 'mouse') pick(e)
      }}
      onPointerUp={() => set(null)}
      onPointerCancel={() => set(null)}
      onPointerLeave={() => set(null)}
    >
      <title>{label}</title>
      <defs>
        <linearGradient id={`w${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="rgb(var(--accent))" stopOpacity="0.18" />
          <stop offset="1" stopColor="rgb(var(--accent))" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width={W} height={H} fill="transparent" />
      <polygon points={area} fill={`url(#w${id})`} />
      <polyline points={line} fill="none" stroke="rgb(var(--accent))" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {a ? (
        <>
          <line x1={a[0]} x2={a[0]} y1={0} y2={H} stroke="rgb(var(--fg-muted))" strokeWidth={1} />
          <circle cx={a[0]} cy={a[1]} r={4} fill="rgb(var(--accent))" stroke="rgb(var(--surface-1))" strokeWidth={2} />
        </>
      ) : (
        <circle cx={lx} cy={ly} r={4} fill="rgb(var(--accent))" stroke="rgb(var(--surface-1))" strokeWidth={2} />
      )}
    </svg>
  )
}

function TrendRow({ name, series, dropping }: { name: string; series: { day: string; e1rm: number }[]; dropping: boolean }) {
  const [i, setI] = useState<number | null>(null)
  const n = series.length
  const shown = series[i ?? n - 1]
  const delta = series[n - 1].e1rm - series[n - 2].e1rm
  const last = series[n - 1].e1rm
  const Arrow = delta > 0.05 ? ArrowUpRight : delta < -0.05 ? ArrowDownRight : MoveRight
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="flex-1 min-w-0">
        <div className="truncate text-sm font-medium text-fg">{name}</div>
        <div className="mt-1 flex items-baseline gap-1">
          <span className="num text-[26px] text-fg">{fmtKg(shown.e1rm)}</span>
          <span className="text-xs font-semibold text-fg-muted">kg</span>
          {i === null ? (
            <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs text-fg-muted">
              <Arrow size={13} strokeWidth={2.5} />
              {fmtSigned(delta)} kg
            </span>
          ) : (
            <span className="ml-1.5 text-xs text-fg-muted">{shown.day.split('-').reverse().slice(0, 2).join('/')}</span>
          )}
        </div>
        {dropping && (
          <div className="mt-1.5 chip border border-warn/25 bg-warn/10 text-warn">
            <TriangleAlert size={12} strokeWidth={2.5} />
            Desempenho em queda
          </div>
        )}
      </div>
      <Sparkline values={series.map((p) => p.e1rm)} label={`${name}: 1RM estimado de ${fmtKg(last)} kg`} onScrub={setI} />
    </li>
  )
}

function best(sets: SetEntry[]): SetEntry | null {
  let b: SetEntry | null = null
  for (const s of sets) {
    if (s.deleted) continue
    if (!b || s.weight_kg > b.weight_kg || (s.weight_kg === b.weight_kg && s.reps > b.reps)) b = s
  }
  return b
}

export default function Progress({
  store,
  today,
  onHistory,
  onWrapped,
}: {
  store: Store
  today: string
  onHistory?: () => void
  onWrapped?: (p: Period) => void
}) {
  const state = useStoreState(store)
  const plan = state.plan
  if (!plan) return <div className="card p-6 text-center text-fg-muted">Sem dados ainda.</div>
  const vol = weeklyVolume(plan, state.sessions, state.sets, mondayOf(today))
  const bars = Object.entries(vol)
    .map(([m, v]) => ({ label: MUSCLE_PT[m] ?? m, value: v }))
    .sort((a, b) => b.value - a.value)
  const sum = summary(state.sessions, state.sets, today, state.skips)

  // Estimated 1RM needs a load, so bodyweight exercises stay out of the strength chart.
  const trends = plan.exercises
    .filter((e) => !e.bodyweight)
    .map((e) => ({ e, t: performanceDrop(state.sets, state.sessions, e.id) }))
    .filter((x) => x.t.series.length >= 2)
  const records = plan.exercises
    .map((e) => ({ e, b: best(state.sets.filter((s) => s.exercise_id === e.id)) }))
    .filter((x): x is { e: typeof x.e; b: SetEntry } => x.b !== null)

  const tiles: [typeof Flame, number, string][] = [
    [Flame, sum.streak.count, sum.streak.count === 1 ? 'dia de sequência' : 'dias de sequência'],
    [Trophy, sum.records, sum.records === 1 ? 'recorde' : 'recordes'],
    [CalendarCheck, sum.fullWeeks, sum.fullWeeks === 1 ? 'semana completa' : 'semanas completas'],
  ]

  return (
    <div className="space-y-4 stagger">
      <header className="pt-1">
        <div className="eyebrow">Nível {sum.level} · {sum.xp} XP</div>
        <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">Progresso</h1>
      </header>

      {onWrapped && <WrappedList state={state} today={today} onOpen={onWrapped} />}

      <ul className="grid grid-cols-3 gap-2.5">
        {tiles.map(([Icon, value, label]) => (
          <li key={label} className="card px-3 py-3">
            <Icon size={16} strokeWidth={2.25} className="text-accent" />
            <div className="num mt-2 text-[34px] text-fg">{value}</div>
            <div className="mt-1 text-[11px] leading-tight text-fg-faint">{label}</div>
          </li>
        ))}
      </ul>

      {onHistory && (
        <button onClick={onHistory} className="card flex w-full items-center gap-3 px-4 min-h-[64px] text-left transition-transform active:scale-[0.99]">
          <span className="grid place-items-center w-9 h-9 shrink-0 rounded-xl bg-surface-3/70 text-accent">
            <History size={18} strokeWidth={2.25} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-semibold">Histórico de treinos</span>
            <span className="block text-sm text-fg-muted">Séries, cargas e dias pulados</span>
          </span>
          <ChevronRight size={18} strokeWidth={2.25} className="shrink-0 text-fg-faint" />
        </button>
      )}

      <section className="card p-4">
        <h2 className="text-base font-bold tracking-tight">Volume desta semana</h2>
        <p className="mb-3 text-xs text-fg-muted">Séries por músculo (séries indiretas contam metade).</p>
        {bars.length ? <VolumeBars data={bars} /> : <p className="well px-3 py-4 text-center text-sm text-fg-faint">Nenhuma série registrada nesta semana.</p>}
      </section>

      <section className="card p-4">
        <h2 className="text-base font-bold tracking-tight">Força estimada por exercício</h2>
        <p className="text-xs text-fg-muted">Repetição máxima estimada (1RM), por sessão. Toque no gráfico para ver cada sessão.</p>
        {trends.length === 0 && <p className="well mt-3 px-3 py-4 text-center text-sm text-fg-faint">São necessárias ao menos duas sessões do mesmo exercício.</p>}
        <ul className="mt-1 divide-y divide-line/[0.06]">
          {trends.map(({ e, t }) => (
            <TrendRow key={e.id} name={e.name} series={t.series} dropping={t.dropping} />
          ))}
        </ul>
      </section>

      <section className="card p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-bold tracking-tight">Recordes</h2>
          {records.length > 0 && <span className="text-xs text-fg-faint">{records.length} exercícios</span>}
        </div>
        {records.length === 0 ? (
          <p className="well mt-3 px-3 py-4 text-center text-sm text-fg-faint">Ainda sem séries registradas.</p>
        ) : (
          <ul className="mt-3 grid grid-cols-2 gap-2.5">
            {records.map(({ e, b }) => (
              <li key={e.id} className="well flex flex-col justify-between gap-2 p-3">
                <div className="flex items-start gap-1.5">
                  <Trophy size={13} strokeWidth={2.5} className="mt-0.5 shrink-0 text-accent" />
                  <span className="line-clamp-2 text-xs font-medium leading-snug text-fg-muted">{e.name}</span>
                </div>
                {e.bodyweight ? (
                  <div className="flex items-baseline gap-1">
                    <span className="num text-[28px] text-fg">{b.reps}</span>
                    <span className="text-xs font-semibold text-fg-muted">{b.reps === 1 ? 'repetição' : 'repetições'}</span>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-1">
                    <span className="num text-[28px] text-fg">{fmtKg(b.weight_kg)}</span>
                    <span className="text-xs font-semibold text-fg-muted">kg × {b.reps}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-base font-bold tracking-tight">Conquistas</h2>
          <span className="text-xs text-fg-faint">{sum.badges.length} de {BADGE_TOTAL}</span>
        </div>
        <BadgeGrid earned={sum.badges} />
      </section>
    </div>
  )
}
