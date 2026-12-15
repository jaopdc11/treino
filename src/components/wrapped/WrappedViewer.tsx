import { LoaderCircle, Share2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { State } from '../../data/store'
import { buildWrapped } from '../../domain/wrapped/build'
import { periodKey, periodLabel } from '../../domain/wrapped/period'
import type { Period } from '../../domain/wrapped/types'
import { shareCard } from '../../native/share'
import CardFrame from './CardFrame'
import { CardBody, cardEyebrow } from './cards'

/** Full-screen, story-style retrospective: tap right to advance, left to go back. */
export default function WrappedViewer({ state, period, today, onClose }: { state: State; period: Period; today: string; onClose: () => void }) {
  const cards = useMemo(() => buildWrapped(state, period, today), [state, period, today])
  const label = periodLabel(period)
  const [i, setI] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  // A sync while the viewer is open can shrink the deck; keep the position inside it.
  useEffect(() => setI((x) => Math.min(x, cards.length - 1)), [cards.length])
  const idx = Math.min(i, cards.length - 1)
  const card = cards[idx]

  const go = useCallback(
    (d: number) => {
      setError(null)
      setI((x) => Math.max(0, Math.min(cards.length - 1, x + d)))
    },
    [cards.length],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onClose])

  async function share() {
    const node = frame.current
    if (!node || busy) return
    setBusy(true)
    setError(null)
    // Freezes the animations in their final state. Left on: the card node is replaced when the card changes,
    // and removing it here would replay every entry animation.
    node.classList.add('wrapped-export')
    try {
      await new Promise((r) => requestAnimationFrame(() => r(null)))
      await shareCard(node, `retrospectiva-${periodKey(period)}-${String(idx + 1).padStart(2, '0')}-${card.type}`)
    } catch (e) {
      // Closing the share sheet without choosing an app is not an error.
      if (!/cancel/i.test(String((e as Error)?.message ?? e))) setError('Não foi possível gerar a imagem deste cartão.')
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Retrospectiva: ${label}`}
      className="fixed inset-0 z-50 flex flex-col bg-canvas text-fg"
      style={{ paddingTop: 'max(0.75rem, var(--safe-top))', paddingBottom: 'max(0.75rem, var(--safe-bottom))' }}
    >
      <div className="ambient" aria-hidden />
      <div className="relative z-[1] mx-auto flex w-full max-w-xl flex-col gap-3 px-4">
        <ol className="flex gap-1" aria-label="Progresso da retrospectiva">
          {cards.map((_, k) => (
            <li
              key={k}
              aria-current={k === idx ? 'step' : undefined}
              aria-label={`Cartão ${k + 1} de ${cards.length}`}
              className="h-1 flex-1 overflow-hidden rounded-full bg-fg/15"
            >
              <span className={`block h-full rounded-full bg-accent transition-[width] duration-300 ${k <= idx ? 'w-full' : 'w-0'}`} />
            </li>
          ))}
        </ol>
        <div className="flex items-center justify-between">
          <div>
            <div className="eyebrow">{period.kind === 'month' ? 'Retrospectiva mensal' : 'Retrospectiva anual'}</div>
            <div className="text-base font-bold tracking-tight">{label}</div>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="icon-btn">
            <X size={20} strokeWidth={2.25} />
          </button>
        </div>
      </div>

      <div className="relative z-[1] flex min-h-0 flex-1 items-center justify-center px-4 py-3">
        <div className="relative" style={{ width: 'min(100%, calc((100dvh - 11.5rem) * 9 / 16))', aspectRatio: '9 / 16' }}>
          <div key={idx} className="animate-enter h-full w-full">
            <CardFrame ref={frame} eyebrow={cardEyebrow(card, period.kind)} footer={label}>
              <CardBody card={card} kind={period.kind} />
            </CardFrame>
          </div>
          <button aria-label="Cartão anterior" onClick={() => go(-1)} className="absolute inset-y-0 left-0 w-[35%] outline-none" disabled={idx === 0} />
          <button aria-label="Próximo cartão" onClick={() => go(1)} className="absolute inset-y-0 right-0 w-[65%] outline-none" disabled={idx === cards.length - 1} />
        </div>
      </div>

      <div className="relative z-[1] mx-auto flex w-full max-w-xl items-center justify-between gap-3 px-4">
        <span className="num text-lg text-fg-faint">
          {idx + 1} / {cards.length}
        </span>
        {error && <span className="flex-1 text-right text-sm text-bad">{error}</span>}
        {card.type !== 'skips' && (
          <button onClick={() => void share()} disabled={busy} className="btn btn-primary gap-2">
            {busy ? <LoaderCircle size={18} className="animate-spin" /> : <Share2 size={18} strokeWidth={2.25} />}
            Compartilhar
          </button>
        )}
      </div>
    </div>,
    document.body,
  )
}
