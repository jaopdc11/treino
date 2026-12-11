import { useId } from 'react'

interface Props {
  size?: number
  /** Unlit = streak at zero: grey, still, no glow. */
  lit?: boolean
  /** Finish-screen entrance: ignites from nothing and throws two shock rings. */
  ignite?: boolean
  className?: string
}

const OUTER =
  'M32 2C36.5 14 50 22.5 52.5 39.5C55 57 45 76 32 78C19 76 9.5 66 9.5 50.5C9.5 38.5 17 30.5 21.5 22C23 30 26 34.5 30 36.5C27.5 24.5 29.5 12.5 32 2Z'
const INNER =
  'M32 33C36.5 41.5 44.5 47.5 44.5 58.5C44.5 68 38.5 74.5 32 74.5C25.5 74.5 19.5 69.5 19.5 60.5C19.5 52.5 25.5 48.5 28 42C29 47.5 31 50 33.5 50.5C32 45 31 39.5 32 33Z'
const CORE = 'M32 52C35 56 38 59 38 64C38 68.5 35.5 71.5 32 71.5C28.5 71.5 26 68.5 26 64.5C26 60.5 29.5 57 32 52Z'

const EMBERS = [
  { left: '30%', bottom: '58%', dx: '-8px', delay: '0s', s: 4 },
  { left: '62%', bottom: '64%', dx: '7px', delay: '0.9s', s: 3 },
  { left: '48%', bottom: '78%', dx: '-3px', delay: '1.7s', s: 3 },
]

/** Streak flame drawn in SVG, tinted by the theme accent. */
export default function Flame({ size = 72, lit = true, ignite = false, className = '' }: Props) {
  const id = useId().replace(/:/g, '')
  const h = size * 1.25
  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: size, height: h }} aria-hidden>
      {lit && (
        <div
          className="flame-glow absolute inset-[-30%] rounded-full"
          style={{ background: 'radial-gradient(closest-side, rgb(var(--accent) / 0.55), rgb(var(--accent) / 0.12) 60%, transparent)', filter: 'blur(6px)' }}
        />
      )}
      {ignite && (
        <>
          <span className="burst-ring absolute inset-0 m-auto rounded-full border-2 border-accent/70" style={{ width: size, height: size }} />
          <span className="burst-ring absolute inset-0 m-auto rounded-full border border-accent-hi/60" style={{ width: size, height: size, animationDelay: '220ms' }} />
        </>
      )}
      <svg viewBox="0 0 64 80" width={size} height={h} className={`relative ${ignite ? 'flame-ignite' : ''}`}>
        <defs>
          <linearGradient id={`o${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(var(--accent))" stopOpacity="0.75" />
            <stop offset="0.55" stopColor="rgb(var(--accent))" />
            <stop offset="1" stopColor="rgb(var(--accent-hi))" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id={`i${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(var(--accent-hi))" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(var(--surface-3))" />
            <stop offset="1" stopColor="rgb(var(--fg-faint))" />
          </linearGradient>
        </defs>
        {lit ? (
          <>
            <g className="flame-body">
              <path d={OUTER} fill={`url(#o${id})`} />
              <path d={OUTER} fill="none" stroke="rgb(255 255 255 / 0.18)" strokeWidth="1" />
            </g>
            <g className="flame-core">
              <path d={INNER} fill={`url(#i${id})`} />
              <path d={CORE} fill="#fff" opacity="0.9" />
            </g>
          </>
        ) : (
          <>
            <path d={OUTER} fill={`url(#g${id})`} opacity="0.7" />
            <path d={INNER} fill="rgb(var(--surface-3))" />
          </>
        )}
      </svg>
      {lit &&
        EMBERS.map((e, i) => (
          <span
            key={i}
            className="flame-ember absolute rounded-full bg-accent-hi"
            style={{ left: e.left, bottom: e.bottom, width: e.s, height: e.s, animationDelay: e.delay, ['--dx' as string]: e.dx }}
          />
        ))}
    </div>
  )
}
