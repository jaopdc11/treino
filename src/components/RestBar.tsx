import { SkipForward, Timer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cancelRest, extendRest, restRemaining, subscribeRest } from '../native/restTimer'

function fmt(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const R = 26
const C = 2 * Math.PI * R

/**
 * Rest countdown docked just above the bottom navigation, where the thumb already is.
 * A spacer of the same height stays in the flow so it never covers the last card.
 */
export default function RestBar() {
  const [left, setLeft] = useState<number | null>(restRemaining())
  const [total, setTotal] = useState<number>(() => restRemaining() ?? 0)
  const prev = useRef<number | null>(left)
  const extending = useRef(false)

  useEffect(
    () =>
      subscribeRest(() => {
        const now = restRemaining()
        const before = prev.current
        if (now !== null && (before === null || now > before)) {
          if (extending.current) setTotal((t) => t + (now - (before ?? 0)))
          else setTotal(now)
        }
        extending.current = false
        prev.current = now
        setLeft(now)
      }),
    [],
  )

  if (left === null) return null
  const frac = total > 0 ? Math.min(1, left / total) : 0
  const urgent = left <= 10

  return (
    <>
      <div aria-hidden className="h-24" />
      {createPortal(
        <div
          role="timer"
          aria-label={`Descanso: ${fmt(left)} restantes`}
          className="animate-dock fixed inset-x-3 z-20 mx-auto max-w-[calc(36rem-1.5rem)]"
          style={{ bottom: 'calc(var(--nav-h) + var(--safe-bottom) + 10px)' }}
        >
          <div
            className="flex items-center gap-3 rounded-[24px] border border-accent/25 p-2.5 pr-2 backdrop-blur-xl"
            style={{
              background: 'linear-gradient(180deg, rgb(var(--surface-3) / 0.92), rgb(var(--surface-2) / 0.95))',
              boxShadow: '0 18px 40px -12px rgb(0 0 0 / 0.85), 0 0 0 1px rgb(0 0 0 / 0.4), 0 0 30px -10px rgb(var(--accent) / 0.45), inset 0 1px 0 rgb(255 255 255 / 0.07)',
            }}
          >
            <div className={`relative w-[60px] h-[60px] shrink-0 ${urgent ? 'rest-urgent' : ''}`}>
              <svg viewBox="0 0 60 60" className="absolute inset-0 -rotate-90">
                <circle cx="30" cy="30" r={R} fill="none" stroke="rgb(var(--canvas) / 0.8)" strokeWidth="5" />
                <circle
                  cx="30"
                  cy="30"
                  r={R}
                  fill="none"
                  stroke="rgb(var(--accent))"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={C}
                  strokeDashoffset={C * (1 - frac)}
                  style={{ transition: 'stroke-dashoffset 300ms linear', filter: 'drop-shadow(0 0 4px rgb(var(--accent) / 0.6))' }}
                />
              </svg>
              <Timer size={20} strokeWidth={2.25} className="absolute inset-0 m-auto text-accent" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="eyebrow !text-[10px]">Descanso</div>
              <div className={`num text-[40px] ${urgent ? 'text-accent' : 'text-fg'}`}>{fmt(left)}</div>
            </div>
            <button
              onClick={() => {
                extending.current = true
                void extendRest(30)
              }}
              className="btn btn-secondary h-12 px-3.5 text-sm"
            >
              +30 s
            </button>
            <button onClick={() => void cancelRest()} className="btn btn-ghost h-12 px-3 text-sm" aria-label="Pular descanso">
              <SkipForward size={16} strokeWidth={2.25} />
              Pular
            </button>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
