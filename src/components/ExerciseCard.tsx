import { Check, History, Info, MoreVertical, PlayCircle, Repeat2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Exercise, SetEntry, WorkoutExercise } from '../domain/types'
import ExerciseVideo from './ExerciseVideo'

interface Props {
  exercise: Exercise
  we: WorkoutExercise
  sets: number
  last: SetEntry[]
  onSubstitute?: () => void
  substituted?: boolean
  /** Opens the exercise options (swap, skip, remove). */
  onOptions?: () => void
  optionsOpen?: boolean
  /** Short context tag under the title, e.g. "Extra de hoje". */
  tag?: string
  /** Inline panel under the header: options, confirmations. */
  panel?: ReactNode
  /** 1-based order in the workout, shown as the card's badge. */
  order?: number
  /** Saved sets so far; when it reaches `sets` the card is marked complete. */
  done?: number
  children: ReactNode
}

export default function ExerciseCard({
  exercise,
  we,
  sets,
  last,
  onSubstitute,
  substituted,
  onOptions,
  optionsOpen,
  tag,
  panel,
  order,
  done = 0,
  children,
}: Props) {
  const side = exercise.unilateral ? ' por lado' : ''
  const lastText = last
    .map((s) => (exercise.bodyweight ? `${s.reps} reps` : `${String(s.weight_kg).replace('.', ',')} kg × ${s.reps}`))
    .join(', ')
  const complete = done >= sets && sets > 0
  const [showVideo, setShowVideo] = useState(false)
  return (
    <section
      className={`card p-4 space-y-3 transition-[border-color,box-shadow] duration-500 ${complete ? '!border-accent/30' : ''}`}
      style={complete ? { boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.05), 0 12px 36px -18px rgb(var(--accent) / 0.45)' } : undefined}
    >
      <header className="space-y-2.5">
        <div className="flex items-start gap-3">
          <span
            className={`num grid place-items-center w-10 h-10 shrink-0 rounded-xl text-lg transition-colors duration-300 ${
              complete ? 'text-accent-ink bg-accent' : 'text-fg-muted bg-surface-3/70 border border-line/[0.06]'
            }`}
            aria-hidden
          >
            {complete ? <Check size={20} strokeWidth={3} /> : String(order ?? we.position).padStart(2, '0')}
          </span>
          <div className="flex-1 min-w-0 pt-0.5">
            {exercise.video ? (
              <h2 className="text-[17px] font-bold leading-snug tracking-tight">
                <button
                  onClick={() => setShowVideo((v) => !v)}
                  aria-expanded={showVideo}
                  className={`inline text-left transition-colors ${showVideo ? 'text-accent' : ''}`}
                >
                  {exercise.name}
                  <PlayCircle size={16} strokeWidth={2.25} className="ml-1.5 inline -mt-0.5 text-accent" aria-hidden />
                  <span className="sr-only">{showVideo ? ' — ocultar execução' : ' — ver execução'}</span>
                </button>
              </h2>
            ) : (
              <h2 className="text-[17px] font-bold leading-snug tracking-tight">{exercise.name}</h2>
            )}
            <p className="mt-0.5 text-sm text-fg-muted">
              {sets} {sets === 1 ? 'série' : 'séries'} de {we.rep_min}–{we.rep_max} repetições{side}
            </p>
            {tag && <span className="chip mt-1.5 bg-accent/10 text-accent">{tag}</span>}
          </div>
          {onSubstitute && (
            <button
              onClick={onSubstitute}
              className={`btn shrink-0 !min-h-[40px] h-10 rounded-full px-3 text-xs border ${
                substituted ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line/10 bg-surface-3/50 text-fg-muted'
              }`}
            >
              <Repeat2 size={15} strokeWidth={2.25} />
              {substituted ? 'Original' : 'Substituir'}
            </button>
          )}
          {onOptions && (
            <button
              onClick={onOptions}
              aria-label={`Opções de ${exercise.name}`}
              aria-expanded={Boolean(optionsOpen)}
              className={`icon-btn shrink-0 !w-10 !h-10 rounded-full border ${
                optionsOpen ? 'border-accent/40 bg-accent/10 text-accent' : 'border-line/10 bg-surface-3/50'
              }`}
            >
              <MoreVertical size={17} strokeWidth={2.25} />
            </button>
          )}
        </div>
        {we.note && (
          <div className="flex gap-2 text-sm text-fg-muted">
            <Info size={15} strokeWidth={2} className="mt-0.5 shrink-0 text-fg-faint" />
            <p>{we.note}</p>
          </div>
        )}
        {showVideo && exercise.video && <ExerciseVideo video={exercise.video} title={exercise.name} />}
        {panel}
        {last.length > 0 && (
          <div className="well flex items-center gap-2.5 px-3 py-2.5">
            <History size={15} strokeWidth={2.25} className="shrink-0 text-accent" />
            <p className="text-sm text-fg">Última vez: {lastText}</p>
          </div>
        )}
      </header>
      {sets > 0 && (
        <div className="flex gap-1" aria-hidden>
          {Array.from({ length: sets }, (_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i < done ? 'bg-accent' : 'bg-surface-3'}`} />
          ))}
        </div>
      )}
      {children}
    </section>
  )
}
