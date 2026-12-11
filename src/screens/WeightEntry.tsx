import { Check } from 'lucide-react'
import { useState } from 'react'
import type { Store } from '../data/store'
import { nowIso } from '../data/ids'
import { addDays } from '../domain/dates'
import { fmtKg } from '../domain/format'
import { parseKg } from '../domain/parse'
import { movingAverage7, weeklyRate } from '../domain/weight'
import { updateWidget } from '../native/widget'

export default function WeightEntry({ store, today, onDone }: { store: Store; today: string; onDone: () => void }) {
  const [day, setDay] = useState(today)
  const existing = store.state().weights.find((w) => w.day === day && !w.deleted)
  const [text, setText] = useState(existing ? String(existing.kg).replace('.', ',') : '')
  const [erro, setErro] = useState<string | null>(null)

  async function save() {
    const kg = parseKg(text)
    if (kg === null || kg < 30 || kg > 250) return setErro('Informe um peso válido.')
    setErro(null)
    await store.write({
      path: `/weights/${day}`,
      body: { day, kg, updated_at: nowIso(), deleted: false },
      entity: 'weight',
    })
    const ws = store.state().weights
    await updateWidget({
      kg: ws.find((w) => w.day === today && !w.deleted)?.kg ?? null,
      avg7: movingAverage7(ws, today),
      rateKgWeek: weeklyRate(ws, today),
      day: today,
    })
    onDone()
  }

  const yesterday = addDays(today, -1)
  const avg = movingAverage7(store.state().weights, today)
  const days: [string, string][] = [
    [today, 'Hoje'],
    [yesterday, 'Ontem'],
  ]
  const idx = day === today ? 0 : 1
  return (
    <div className="space-y-5">
      <header>
        <div className="eyebrow">Registro diário</div>
        <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">Peso da manhã</h1>
      </header>

      <div className="relative grid grid-cols-2 rounded-2xl bg-surface-1 border border-line/[0.07] p-1" role="group" aria-label="Dia do registro">
        <span
          aria-hidden
          className="absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-surface-3 border border-line/10 transition-transform duration-300 ease-out"
          style={{ transform: `translateX(${idx * 100}%)`, boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.06), 0 4px 12px -4px rgb(0 0 0 / 0.6)' }}
        />
        {days.map(([d, label]) => (
          <button
            key={d}
            aria-pressed={d === day}
            onClick={() => {
              setDay(d)
              const w = store.state().weights.find((x) => x.day === d && !x.deleted)
              setText(w ? String(w.kg).replace('.', ',') : '')
            }}
            className={`relative min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${d === day ? 'text-fg' : 'text-fg-faint'}`}
          >
            {label}
            <span className="ml-1.5 font-normal text-fg-faint">{d.split('-').reverse().slice(0, 2).join('/')}</span>
          </button>
        ))}
      </div>

      <label className="card block px-5 pt-4 pb-5">
        <span className="eyebrow">Peso (kg)</span>
        <span className="mt-2 flex items-baseline justify-center gap-2">
          <input
            inputMode="decimal"
            aria-label="Peso em quilogramas"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void save()}
            placeholder="70,4"
            autoFocus
            className="num w-full min-w-0 bg-transparent text-center text-[84px] text-fg outline-none placeholder:text-fg-faint/40 caret-accent"
          />
        </span>
        <span className="mt-1 block text-center text-sm font-semibold text-fg-muted">quilogramas</span>
      </label>

      {avg !== null && (
        <div className="well flex items-center justify-between px-4 py-3 text-sm">
          <span className="text-fg-muted">Média de 7 dias</span>
          <span className="num text-xl text-fg">{fmtKg(avg)} kg</span>
        </div>
      )}

      {erro && (
        <p role="alert" className="rounded-xl bg-bad/10 border border-bad/25 px-3 py-2 text-sm text-bad">
          {erro}
        </p>
      )}
      <button onClick={() => void save()} className="btn btn-primary w-full h-14 text-lg">
        <Check size={20} strokeWidth={3} />
        Salvar peso
      </button>
    </div>
  )
}
