import type { ReactNode } from 'react'
import { fmtKg, fmtSigned } from '../../domain/format'
import { monthName } from '../../domain/wrapped/period'
import { tonnes } from '../../domain/wrapped/build'
import type { CalState, Period, WrappedCard } from '../../domain/wrapped/types'

const WEEKDAYS = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo']
const WEEK_INITIALS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

function dm(day: string): string {
  return `${day.slice(8, 10)}/${day.slice(5, 7)}`
}

function int(n: number): string {
  return Math.round(n).toLocaleString('pt-BR')
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many
}

function duration(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  return h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`
}

/* ── Building blocks (sizes in cqw, see CardFrame) ─────────────────────── */

function Title({ children }: { children: ReactNode }) {
  return (
    <h2 className="font-bold tracking-tight text-fg" style={{ fontSize: '7cqw', lineHeight: 1.1 }}>
      {children}
    </h2>
  )
}

function Big({ children, size = 30 }: { children: ReactNode; size?: number }) {
  return (
    <div className="num text-accent-hi" style={{ fontSize: `${size}cqw`, textShadow: '0 0 8cqw rgb(var(--accent) / 0.35)' }}>
      {children}
    </div>
  )
}

function Lead({ children }: { children: ReactNode }) {
  return (
    <p className="text-fg" style={{ fontSize: '5cqw', lineHeight: 1.3 }}>
      {children}
    </p>
  )
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="text-fg-muted" style={{ fontSize: '3.6cqw', lineHeight: 1.4 }}>
      {children}
    </p>
  )
}

function Stack({ children, gap = 4 }: { children: ReactNode; gap?: number }) {
  return (
    <div className="stagger flex flex-col" style={{ gap: `${gap}cqw` }}>
      {children}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between border-b border-line/10" style={{ gap: '4cqw', paddingBottom: '2.4cqw' }}>
      <span className="text-fg-muted" style={{ fontSize: '4cqw' }}>
        {label}
      </span>
      <span className="num text-right text-fg" style={{ fontSize: '7cqw' }}>
        {value}
      </span>
    </div>
  )
}

/* ── Calendar ──────────────────────────────────────────────────────────── */

const CAL_STYLE: Record<CalState, { bg: string; border: string; label: string | null }> = {
  gym: { bg: 'rgb(var(--accent))', border: 'transparent', label: 'Academia' },
  home: { bg: 'rgb(var(--accent) / 0.25)', border: 'rgb(var(--accent) / 0.7)', label: 'Em casa' },
  skipped: { bg: 'rgb(var(--warn) / 0.25)', border: 'rgb(var(--warn) / 0.6)', label: 'Pulado' },
  missed: { bg: 'rgb(var(--bad) / 0.18)', border: 'rgb(var(--bad) / 0.45)', label: 'Falta' },
  rest: { bg: 'rgb(var(--surface-3) / 0.6)', border: 'transparent', label: 'Descanso' },
  pending: { bg: 'transparent', border: 'rgb(var(--fg) / 0.5)', label: null },
  future: { bg: 'transparent', border: 'rgb(var(--line) / 0.08)', label: null },
  before: { bg: 'transparent', border: 'rgb(var(--line) / 0.08)', label: null },
}

function Calendar({ card }: { card: Extract<WrappedCard, { type: 'calendar' }> }) {
  const offset = (new Date(Date.UTC(card.year, card.month - 1, 1)).getUTCDay() + 6) % 7
  const used = new Set(card.days.map((d) => d.state))
  return (
    <Stack gap={5}>
      <Title>Seu mês, dia a dia</Title>
      <div className="grid grid-cols-7" style={{ gap: '1.8cqw' }} role="grid" aria-label={`Calendário de ${monthName(card.month)}`}>
        {WEEK_INITIALS.map((w, i) => (
          <div key={i} className="text-center font-semibold text-fg-faint" style={{ fontSize: '3cqw' }}>
            {w}
          </div>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <div key={`o${i}`} />
        ))}
        {card.days.map((d) => {
          const st = CAL_STYLE[d.state]
          return (
            <div
              key={d.day}
              role="gridcell"
              aria-label={`${dm(d.day)}: ${st.label ?? 'sem registro'}`}
              className="grid aspect-square place-items-center"
              style={{ background: st.bg, border: `1px solid ${st.border}`, borderRadius: '2cqw', fontSize: '3.2cqw' }}
            >
              <span className={d.state === 'gym' ? 'font-bold text-accent-ink' : 'text-fg-muted'}>{Number(d.day.slice(8))}</span>
            </div>
          )
        })}
      </div>
      <div className="flex flex-wrap" style={{ gap: '2cqw 4cqw' }}>
        {(Object.keys(CAL_STYLE) as CalState[])
          .filter((k) => CAL_STYLE[k].label && used.has(k))
          .map((k) => (
            <span key={k} className="flex items-center text-fg-muted" style={{ gap: '1.6cqw', fontSize: '3.2cqw' }}>
              <span style={{ width: '3cqw', height: '3cqw', borderRadius: '0.8cqw', background: CAL_STYLE[k].bg, border: `1px solid ${CAL_STYLE[k].border}` }} />
              {CAL_STYLE[k].label}
            </span>
          ))}
      </div>
    </Stack>
  )
}

function Months({ card }: { card: Extract<WrappedCard, { type: 'months' }> }) {
  const max = Math.max(1, ...card.months.map((m) => m.tonnage))
  return (
    <Stack gap={5}>
      <Title>Seu ano, mês a mês</Title>
      <div className="flex items-end" style={{ gap: '1.6cqw', height: '60cqw' }}>
        {card.months.map((m) => (
          <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end" style={{ gap: '1.4cqw' }}>
            <span className="num text-fg-muted" style={{ fontSize: '3.4cqw' }}>
              {m.workouts || ''}
            </span>
            <div
              className="w-full"
              style={{
                height: `${Math.max(1.5, (m.tonnage / max) * 100)}%`,
                borderRadius: '1.2cqw 1.2cqw 0 0',
                background: m.month === card.best ? 'rgb(var(--accent))' : 'rgb(var(--accent) / 0.3)',
              }}
            />
            <span className="text-fg-faint" style={{ fontSize: '3cqw' }}>
              {monthName(m.month).slice(0, 1)}
            </span>
          </div>
        ))}
      </div>
      <Note>
        Altura: tonelagem do mês. Número: treinos na academia.
        {card.best ? ` Mês mais forte: ${monthName(card.best).toLowerCase()}.` : ''}
      </Note>
    </Stack>
  )
}

function Bars({ bars }: { bars: { label: string; value: number }[] }) {
  const max = Math.max(1, ...bars.map((b) => b.value))
  return (
    <ul className="flex flex-col" style={{ gap: '2.6cqw' }}>
      {bars.map((b, i) => (
        <li key={b.label}>
          <div className="flex items-baseline justify-between" style={{ fontSize: '3.8cqw' }}>
            <span className="text-fg">{b.label}</span>
            <span className="num text-fg-muted" style={{ fontSize: '4.6cqw' }}>
              {fmtKg(b.value, b.value % 1 ? 1 : 0)}
            </span>
          </div>
          <div style={{ marginTop: '1.2cqw', height: '2cqw' }}>
            <div
              className="grow-x h-full"
              style={{
                width: `${(b.value / max) * 100}%`,
                borderRadius: '0 1cqw 1cqw 0',
                background: i === 0 ? 'rgb(var(--accent))' : 'rgb(var(--accent) / 0.55)',
                animationDelay: `${i * 50}ms`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}

function Spark({ points }: { points: { e1rm: number }[] }) {
  const vs = points.map((p) => p.e1rm)
  const lo = Math.min(...vs)
  const hi = Math.max(...vs)
  const span = hi - lo || 1
  const d = vs.map((v, i) => `${(i / Math.max(1, vs.length - 1)) * 100},${30 - ((v - lo) / span) * 26 - 2}`).join(' ')
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" style={{ width: '100%', height: '9cqw' }} aria-hidden>
      <polyline points={d} fill="none" stroke="rgb(var(--accent))" strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

/* ── Cards ─────────────────────────────────────────────────────────────── */

export function cardEyebrow(card: WrappedCard, kind: Period['kind']): string {
  const unit = kind === 'month' ? 'do mês' : 'do ano'
  switch (card.type) {
    case 'opening':
      return kind === 'month' ? 'Retrospectiva mensal' : 'Retrospectiva anual'
    case 'calendar':
    case 'months':
    case 'adherence':
    case 'streak':
    case 'habit':
    case 'time':
    case 'skips':
      return 'Presença'
    case 'records':
    case 'beforeAfter':
    case 'strengthYear':
    case 'tonnage':
    case 'work':
    case 'totals':
      return 'Força'
    case 'muscles':
    case 'weight':
      return 'Corpo'
    case 'effort':
      return 'Esforço'
    case 'xp':
      return 'Experiência'
    case 'milestones':
      return 'Marcos'
    case 'yoy':
      return 'Comparativo'
    case 'profile':
      return `Perfil ${unit}`
    case 'summary':
      return 'Resumo'
  }
}

export function CardBody({ card, kind }: { card: WrappedCard; kind: Period['kind'] }) {
  const period = kind === 'month' ? 'no mês' : 'no ano'
  switch (card.type) {
    case 'opening': {
      const [name, year] = card.kind === 'month' ? card.label.split(' de ') : [card.label, null]
      return (
        <Stack gap={3}>
          <Big size={card.kind === 'month' ? 22 : 40}>{name}</Big>
          {year && <div className="num text-fg" style={{ fontSize: '14cqw' }}>{year}</div>}
          <Lead>{card.kind === 'month' ? 'Seu mês na academia, em números.' : 'Seu ano na academia, em números.'}</Lead>
          {card.partial && <Note>Período em andamento: dados até {dm(card.until)}.</Note>}
        </Stack>
      )
    }
    case 'calendar':
      return <Calendar card={card} />
    case 'months':
      return <Months card={card} />
    case 'adherence': {
      const p = card.done / card.planned
      return (
        <Stack>
          <Title>Treinos realizados</Title>
          <div className="flex items-baseline" style={{ gap: '3cqw' }}>
            <Big>{card.done}</Big>
            <span className="num text-fg-muted" style={{ fontSize: '12cqw' }}>
              / {card.planned}
            </span>
          </div>
          <div className="w-full overflow-hidden bg-surface-3/70" style={{ height: '2.4cqw', borderRadius: '2cqw' }}>
            <div className="grow-x h-full bg-accent" style={{ width: `${Math.min(1, p) * 100}%` }} />
          </div>
          <Lead>
            {Math.round(p * 100)}% dos treinos previstos {period}.
          </Lead>
          <Note>Dias pulados com justificativa não entram na conta; o dia compensado, sim.</Note>
        </Stack>
      )
    }
    case 'streak':
      return (
        <Stack>
          <Title>Maior sequência</Title>
          <Big>{card.longest}</Big>
          <Lead>{plural(card.longest, 'dia de treino seguido.', 'dias de treino seguidos.')}</Lead>
          <Note>
            {card.fullWeeks > 0
              ? `${card.fullWeeks} ${plural(card.fullWeeks, 'semana completa', 'semanas completas')}, com os cinco treinos da semana.`
              : 'Nenhuma semana completa com os cinco treinos.'}
          </Note>
        </Stack>
      )
    case 'habit':
      return (
        <Stack>
          <Title>Seu ritmo</Title>
          <Big size={15}>{WEEKDAYS[card.weekday - 1]}</Big>
          <Lead>é o dia em que você mais treinou, geralmente por volta das {card.time}.</Lead>
          <Note>Com base em {card.sessions} treinos na academia.</Note>
        </Stack>
      )
    case 'time':
      return (
        <Stack>
          <Title>Tempo na academia</Title>
          <div className="flex items-baseline" style={{ gap: '2cqw' }}>
            <Big>{fmtKg(card.hours, card.hours < 10 ? 1 : 0)}</Big>
            <span className="num text-fg-muted" style={{ fontSize: '12cqw' }}>h</span>
          </div>
          <Lead>de treino registradas {period}.</Lead>
          <Note>Treino mais longo: {duration(card.longest.minutes)}, em {dm(card.longest.day)}.</Note>
        </Stack>
      )
    case 'skips':
      return (
        <Stack>
          <Title>Dias pulados</Title>
          <Big>{card.count}</Big>
          {card.count === 0 ? (
            <Lead>Nenhum treino pulado {period}.</Lead>
          ) : (
            <ul className="flex flex-col" style={{ gap: '2.4cqw' }}>
              {card.reasons.slice(0, 6).map((r) => (
                <li key={r.day} className="flex" style={{ gap: '3cqw', fontSize: '3.8cqw' }}>
                  <span className="num shrink-0 text-fg-faint" style={{ fontSize: '4.4cqw' }}>{dm(r.day)}</span>
                  <span className="text-fg">{r.reason}</span>
                </li>
              ))}
              {card.reasons.length > 6 && <Note>E mais {card.reasons.length - 6}.</Note>}
            </ul>
          )}
          <Note>Este cartão fica só no aplicativo e não é compartilhado.</Note>
        </Stack>
      )
    case 'records':
      return (
        <Stack>
          <Title>Recordes</Title>
          <Big>{card.count}</Big>
          <Lead>{plural(card.count, 'série superou', 'séries superaram')} todas as anteriores do mesmo exercício.</Lead>
          {card.jump && (
            <Note>
              Maior evolução: {card.jump.name}, com {fmtSigned(card.jump.pct * 100, 0)}% de força estimada (1RM).
            </Note>
          )}
        </Stack>
      )
    case 'beforeAfter': {
      const j = card.jump
      const Col = ({ label, t }: { label: string; t: typeof j.first }) => (
        <div className="flex-1">
          <div className="eyebrow" style={{ fontSize: '3cqw' }}>{label}</div>
          <div className="num text-fg" style={{ fontSize: '11cqw', marginTop: '1.5cqw' }}>
            {fmtKg(t.kg, t.kg % 1 ? 1 : 0)}
            <span className="text-fg-muted" style={{ fontSize: '6cqw' }}> kg × {t.reps}</span>
          </div>
          <div className="text-fg-faint" style={{ fontSize: '3.2cqw', marginTop: '1cqw' }}>{dm(t.day)}</div>
        </div>
      )
      return (
        <Stack>
          <Title>Antes e depois</Title>
          <Lead>{j.name}</Lead>
          <div className="well flex" style={{ padding: '5cqw', gap: '4cqw', borderRadius: '4cqw' }}>
            <Col label={j.display === 'sessions' ? 'Primeiro treino' : 'Melhor anterior'} t={j.first} />
            <Col label={j.display === 'sessions' ? 'Último treino' : 'Melhor no período'} t={j.last} />
          </div>
          <Big size={18}>{fmtSigned(j.displayPct * 100, 0)}%</Big>
          <Note>
            {j.display === 'sessions'
              ? 'Variação da força estimada (1RM) entre a melhor série do primeiro e a do último treino do período.'
              : 'Variação da força estimada (1RM) entre a melhor série antes do período e a melhor dentro dele.'}
          </Note>
        </Stack>
      )
    }
    case 'strengthYear':
      return (
        <Stack gap={4}>
          <Title>Força ao longo do ano</Title>
          {card.series.map((s) => {
            const a = s.points[0].e1rm
            const b = s.points[s.points.length - 1].e1rm
            return (
              <div key={s.name}>
                <div className="flex items-baseline justify-between" style={{ fontSize: '3.8cqw' }}>
                  <span className="text-fg">{s.name}</span>
                  <span className="num text-fg-muted" style={{ fontSize: '4.6cqw' }}>
                    {fmtKg(a, 0)} → {fmtKg(b, 0)} kg
                  </span>
                </div>
                <Spark points={s.points} />
              </div>
            )
          })}
          <Note>1RM estimada pela melhor série de cada treino.</Note>
        </Stack>
      )
    case 'tonnage':
      return (
        <Stack>
          <Title>Tonelagem</Title>
          <Big size={24}>{tonnes(card.kg)}</Big>
          <Lead>levantadas {period}, somando carga × repetições de todas as séries.</Lead>
          {card.bodyTimes !== null && card.bodyTimes >= 1 && <Note>O equivalente a {int(card.bodyTimes)} vezes o seu peso corporal.</Note>}
        </Stack>
      )
    case 'work':
      return (
        <Stack>
          <Title>Trabalho mecânico</Title>
          <div className="flex items-baseline" style={{ gap: '2cqw' }}>
            <Big size={24}>{int(card.kj)}</Big>
            <span className="num text-fg-muted" style={{ fontSize: '10cqw' }}>kJ</span>
          </div>
          <Lead>Estimativa: carga × gravidade × deslocamento vertical × repetições.</Lead>
          <Note>Considera {Math.round(card.coverage * 100)}% das séries com carga; o deslocamento de cada exercício é aproximado.</Note>
        </Stack>
      )
    case 'totals':
      return (
        <Stack>
          <Title>Em números</Title>
          <Row label="Séries" value={int(card.sets)} />
          <Row label="Repetições" value={int(card.reps)} />
          <Note>
            Exercício mais frequente: {card.top.name}, com {card.top.sets} {plural(card.top.sets, 'série', 'séries')}.
          </Note>
        </Stack>
      )
    case 'muscles':
      return (
        <Stack>
          <Title>Séries por músculo</Title>
          <Bars bars={card.bars.slice(0, 8)} />
          <Note>
            Mais treinado: {card.top}. Menos treinado entre os músculos do plano: {card.least}. Séries indiretas contam metade.
          </Note>
        </Stack>
      )
    case 'weight':
      return (
        <Stack>
          <Title>Peso corporal</Title>
          <div className="flex items-baseline" style={{ gap: '3cqw' }}>
            <span className="num text-fg-muted" style={{ fontSize: '12cqw' }}>{fmtKg(card.start)}</span>
            <span className="text-fg-faint" style={{ fontSize: '8cqw' }}>→</span>
            <Big size={20}>{fmtKg(card.end)}</Big>
          </div>
          <Lead>{fmtSigned(card.diff)} kg {period}.</Lead>
          <Note>Média móvel de 7 dias, para não confundir variação de água com tendência.</Note>
        </Stack>
      )
    case 'effort':
      return (
        <Stack>
          <Title>Proximidade da falha</Title>
          <Big>{fmtKg(card.avgRir)}</Big>
          <Lead>repetições de sobra por série, em média.</Lead>
          {card.hardest && (
            <Note>
              Série mais exigente: {card.hardest.name}, {fmtKg(card.hardest.kg, card.hardest.kg % 1 ? 1 : 0)} kg × {card.hardest.reps}, sem nenhuma repetição de sobra.
            </Note>
          )}
        </Stack>
      )
    case 'xp':
      return (
        <Stack>
          <Title>Experiência</Title>
          <Big size={24}>+{int(card.gained)}</Big>
          <Lead>pontos de experiência {period}.</Lead>
          <Note>Nível {card.level} ao fim do período.</Note>
        </Stack>
      )
    case 'milestones':
      return (
        <Stack gap={3}>
          <Title>Marcos do ano</Title>
          <ul className="flex flex-col" style={{ gap: '2.4cqw' }}>
            {card.items.slice(0, 9).map((m) => (
              <li key={m.label + m.day} className="flex" style={{ gap: '3cqw', fontSize: '3.8cqw' }}>
                <span className="num shrink-0 text-accent" style={{ fontSize: '4.4cqw' }}>{dm(m.day)}</span>
                <span className="text-fg">{m.label}</span>
              </li>
            ))}
          </ul>
          {card.items.length > 9 && <Note>E mais {card.items.length - 9} marcos.</Note>}
        </Stack>
      )
    case 'yoy':
      return (
        <Stack>
          <Title>Comparado a {card.previous}</Title>
          <div className="grid grid-cols-[1fr_auto_auto] items-baseline" style={{ gap: '3cqw 5cqw' }}>
            <span />
            <span className="eyebrow text-right" style={{ fontSize: '3cqw' }}>{card.previous}</span>
            <span className="eyebrow text-right" style={{ fontSize: '3cqw' }}>Este ano</span>
            {card.rows.map((r) => (
              <Row3 key={r.label} {...r} />
            ))}
          </div>
        </Stack>
      )
    case 'profile':
      return (
        <Stack>
          <Lead>Seu perfil {kind === 'month' ? 'neste mês' : 'neste ano'}</Lead>
          <Big size={17}>{card.label}</Big>
          <Note>{card.criterion}</Note>
        </Stack>
      )
    case 'summary':
      return (
        <Stack gap={5}>
          <Title>{card.label}</Title>
          <div className="grid grid-cols-2" style={{ gap: '6cqw 5cqw' }}>
            {card.items.map((it) => (
              <div key={it.label}>
                <div className="text-fg-muted" style={{ fontSize: '3.4cqw' }}>{it.label}</div>
                <div className="num text-fg" style={{ fontSize: it.value.length > 10 ? '6.5cqw' : '10cqw', marginTop: '1.2cqw' }}>
                  {it.value}
                </div>
              </div>
            ))}
          </div>
        </Stack>
      )
  }
}

function Row3({ label, prev, cur }: { label: string; prev: string; cur: string }) {
  return (
    <>
      <span className="text-fg-muted" style={{ fontSize: '3.8cqw' }}>{label}</span>
      <span className="num text-right text-fg-faint" style={{ fontSize: '6cqw' }}>{prev}</span>
      <span className="num text-right text-fg" style={{ fontSize: '6cqw' }}>{cur}</span>
    </>
  )
}
