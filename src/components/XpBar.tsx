import { useEffect, useState } from 'react'

/** Thick progress bar with an animated fill-in and a periodic sheen. */
export default function XpBar({ progress, label, height = 10 }: { progress: number; label: string; height?: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)))
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const r = requestAnimationFrame(() => setShown(pct))
    return () => cancelAnimationFrame(r)
  }, [pct])
  return (
    <div
      className="relative rounded-full bg-canvas/80 border border-line/[0.06] overflow-hidden"
      style={{ height, boxShadow: 'inset 0 1px 2px rgb(0 0 0 / 0.5)' }}
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="bar-sheen relative h-full rounded-full overflow-hidden transition-[width] duration-1000 ease-out"
        style={{
          width: `${Math.max(shown, shown > 0 ? 4 : 0)}%`,
          background: 'linear-gradient(90deg, rgb(var(--accent) / 0.75), rgb(var(--accent)) 60%, rgb(var(--accent-hi)))',
          boxShadow: '0 0 12px rgb(var(--accent) / 0.6)',
        }}
      />
    </div>
  )
}
