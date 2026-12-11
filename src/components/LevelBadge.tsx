import { useId } from 'react'

/** Hexagonal level medallion. The number is decorative: callers always print "Nível N" as text too. */
export default function LevelBadge({ level, size = 56 }: { level: number; size?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <div className="relative shrink-0 grid place-items-center" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 56 56" width={size} height={size} className="absolute inset-0">
        <defs>
          <linearGradient id={`s${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="rgb(var(--accent-hi))" />
            <stop offset="1" stopColor="rgb(var(--accent))" />
          </linearGradient>
          <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgb(var(--accent) / 0.28)" />
            <stop offset="1" stopColor="rgb(var(--accent-soft) / 0.6)" />
          </linearGradient>
        </defs>
        <path d="M28 3 49.65 15.5v25L28 53 6.35 40.5v-25Z" fill={`url(#f${id})`} stroke={`url(#s${id})`} strokeWidth="2" strokeLinejoin="round" />
        <path d="M28 8 45.3 18v20L28 48 10.7 38V18Z" fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="1" />
      </svg>
      <span className="num relative text-fg" style={{ fontSize: size * 0.42 }} data-level={level}>
        {level}
      </span>
    </div>
  )
}
