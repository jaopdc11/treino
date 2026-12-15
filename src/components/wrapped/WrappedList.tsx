import { ChevronRight, Sparkles } from 'lucide-react'
import type { State } from '../../data/store'
import { availablePeriods, monthName, periodKey } from '../../domain/wrapped/period'
import type { Period } from '../../domain/wrapped/types'

/** "Retrospectivas" section of the Progress screen: each year, then its months, most recent first. */
export default function WrappedList({ state, today, onOpen }: { state: State; today: string; onOpen: (p: Period) => void }) {
  const items = availablePeriods(state, today)
  if (items.length === 0) return null
  const years = items.filter((x) => x.period.kind === 'year')
  return (
    <section className="card p-4" aria-labelledby="wrapped-title">
      <h2 id="wrapped-title" className="text-base font-bold tracking-tight">
        Retrospectivas
      </h2>
      <p className="mb-3 text-xs text-fg-muted">Seu mês e seu ano na academia, em cartões para ver e compartilhar.</p>
      <div className="space-y-3">
        {years.map(({ period: yp, partial }) => {
          const months = items.filter((x) => x.period.kind === 'month' && x.period.year === yp.year)
          return (
            <div key={periodKey(yp)} className="space-y-2">
              <button
                onClick={() => onOpen(yp)}
                className="well flex w-full items-center gap-3 px-3 min-h-[56px] text-left transition-transform active:scale-[0.99]"
              >
                <span className="grid place-items-center w-9 h-9 shrink-0 rounded-xl bg-accent/15 text-accent">
                  <Sparkles size={18} strokeWidth={2.25} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold">Retrospectiva de {yp.year}</span>
                  <span className="block text-xs text-fg-muted">{partial ? 'Parcial, até hoje' : 'Ano completo'}</span>
                </span>
                <ChevronRight size={18} strokeWidth={2.25} className="shrink-0 text-fg-faint" />
              </button>
              <div className="grid grid-cols-3 gap-2">
                {months.map(({ period: mp, partial: mPartial }) => (
                  <button
                    key={periodKey(mp)}
                    onClick={() => onOpen(mp)}
                    aria-label={`Retrospectiva de ${mp.kind === 'month' ? monthName(mp.month) : ''} de ${mp.year}${mPartial ? ' (parcial)' : ''}`}
                    className="well flex flex-col items-center justify-center gap-0.5 min-h-[52px] text-sm transition-transform active:scale-[0.98]"
                  >
                    <span className="font-semibold">{mp.kind === 'month' ? monthName(mp.month) : ''}</span>
                    {mPartial && <span className="text-[10px] uppercase tracking-wider text-accent">parcial</span>}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
