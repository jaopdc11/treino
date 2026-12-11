import { CalendarCheck, Flame, Lock, Trophy, type LucideIcon } from 'lucide-react'
import { badges, type Badge } from '../domain/xp'

/** Every badge the rules can award, in their natural order (asked of the domain with unbounded inputs). */
const ALL: Badge[] = badges({ streak: Infinity, records: Infinity, fullWeeks: Infinity })
export const BADGE_TOTAL = ALL.length

function iconFor(id: string): LucideIcon {
  if (id.startsWith('streak')) return Flame
  if (id.startsWith('records')) return Trophy
  return CalendarCheck
}

/** Collection grid: earned badges lit in the accent, the rest shown locked so the goal is visible. */
export default function BadgeGrid({ earned }: { earned: Badge[] }) {
  const have = new Set(earned.map((b) => b.id))
  return (
    <ul className="grid grid-cols-3 gap-2.5" aria-label="Conquistas">
      {ALL.map((b) => {
        const on = have.has(b.id)
        const Icon = iconFor(b.id)
        return (
          <li
            key={b.id}
            className={`relative flex flex-col items-center gap-2 rounded-2xl px-2 pt-3 pb-2.5 text-center border ${
              on ? 'border-accent/25 bg-accent-soft/25' : 'border-line/[0.05] bg-canvas/40'
            }`}
            aria-label={`${b.label}: ${on ? 'conquistada' : 'bloqueada'}`}
          >
            <span
              className={`relative grid place-items-center w-11 h-11 rounded-full ${on ? 'text-accent-ink' : 'text-fg-faint'}`}
              style={
                on
                  ? {
                      background: 'radial-gradient(circle at 35% 30%, rgb(var(--accent-hi)), rgb(var(--accent)) 70%)',
                      boxShadow: '0 0 18px rgb(var(--accent) / 0.45), inset 0 1px 0 rgb(255 255 255 / 0.4)',
                    }
                  : { background: 'rgb(var(--surface-3) / 0.6)', boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.04)' }
              }
            >
              <Icon size={20} strokeWidth={2.25} />
              {!on && (
                <span className="absolute -bottom-1 -right-1 grid place-items-center w-5 h-5 rounded-full bg-surface-1 border border-line/10">
                  <Lock size={10} strokeWidth={2.5} />
                </span>
              )}
            </span>
            <span className={`text-[11px] leading-tight font-medium ${on ? 'text-fg' : 'text-fg-faint'}`}>{b.label}</span>
          </li>
        )
      })}
    </ul>
  )
}
