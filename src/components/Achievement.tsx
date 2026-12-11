import { ArrowBigUpDash, BookOpen, Trophy } from 'lucide-react'

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315]

/** Inline achievement inside an exercise card: lights up once with a sweep and a spark burst. */
export default function Achievement({ kind, text, onSource }: { kind: 'record' | 'raise'; text: string; onSource: () => void }) {
  const Icon = kind === 'record' ? Trophy : ArrowBigUpDash
  return (
    <div
      className="sweep animate-pop relative overflow-hidden flex items-center gap-3 rounded-2xl border border-accent/40 py-2.5 pl-2.5 pr-1"
      style={{
        background: 'linear-gradient(100deg, rgb(var(--accent) / 0.22), rgb(var(--accent-soft) / 0.35) 60%, rgb(var(--surface-2) / 0.5))',
        boxShadow: '0 0 24px -6px rgb(var(--accent) / 0.45), inset 0 1px 0 rgb(255 255 255 / 0.08)',
      }}
      role="status"
    >
      <span className="relative grid place-items-center w-10 h-10 shrink-0">
        {RAYS.map((r) => (
          <span
            key={r}
            className="spark absolute left-1/2 top-1/2 -ml-px -mt-2 h-2 w-0.5 rounded-full bg-accent-hi"
            style={{ ['--r' as string]: `${r}deg`, transformOrigin: '50% 100%' }}
            aria-hidden
          />
        ))}
        <span
          className="grid place-items-center w-10 h-10 rounded-full text-accent-ink"
          style={{ background: 'radial-gradient(circle at 35% 30%, rgb(var(--accent-hi)), rgb(var(--accent)) 70%)', boxShadow: '0 0 16px rgb(var(--accent) / 0.6)' }}
        >
          <Icon size={19} strokeWidth={2.4} />
        </span>
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-accent">{kind === 'record' ? 'Recorde' : 'Progressão'}</span>
        <span className="block text-sm font-semibold leading-snug text-fg">{text}</span>
      </span>
      <button onClick={onSource} className="btn shrink-0 !min-h-[44px] px-2.5 text-xs text-accent" aria-label="Fonte">
        <BookOpen size={14} strokeWidth={2.25} />
        Fonte
      </button>
    </div>
  )
}
