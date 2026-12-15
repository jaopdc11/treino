import { ChevronRight, PlayCircle, Search, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { groupByMainMuscle, mainMuscles, matches } from '../domain/catalog'
import { muscleLabel } from '../domain/muscles'
import type { Exercise } from '../domain/types'
import ExerciseVideo from './ExerciseVideo'

export function SearchField({ value, onChange, label = 'Buscar exercício' }: { value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <div className="relative">
      <Search size={18} strokeWidth={2.25} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-fg-faint" aria-hidden />
      <input
        type="search"
        enterKeyHint="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field h-12 pl-11 pr-12 text-base [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Limpar busca" className="icon-btn absolute right-0 top-0 !h-12">
          <X size={17} strokeWidth={2.25} />
        </button>
      )}
    </div>
  )
}

function muscleLine(ex: Exercise): string | null {
  const main = mainMuscles(ex)
  const keys = main.length ? main : ex.muscles.map((m) => m.muscle)
  return keys.length ? keys.map(muscleLabel).join(' · ') : null
}

function Row({ ex, onPick, videos }: { ex: Exercise; onPick: (ex: Exercise) => void; videos: boolean }) {
  const line = muscleLine(ex)
  const tags = [ex.bodyweight && 'Peso do corpo', ex.unilateral && 'Unilateral', ex.custom && 'Personalizado'].filter(
    (t): t is string => Boolean(t),
  )
  const [showVideo, setShowVideo] = useState(false)
  const video = videos ? ex.video : null
  return (
    <li>
      <div className="flex items-stretch">
        {video && (
          <button
            onClick={() => setShowVideo((v) => !v)}
            aria-label={`${showVideo ? 'Ocultar' : 'Ver'} execução de ${ex.name}`}
            aria-expanded={showVideo}
            className={`grid w-12 shrink-0 place-items-center pl-2 active:bg-surface-3/40 ${showVideo ? 'text-accent' : 'text-fg-muted'}`}
          >
            <PlayCircle size={20} strokeWidth={2.25} />
          </button>
        )}
        <button
          onClick={() => onPick(ex)}
          className={`flex flex-1 min-w-0 items-center gap-3 py-3 pr-4 min-h-[60px] text-left active:bg-surface-3/40 ${video ? 'pl-2' : 'pl-4'}`}
        >
          <span className="flex-1 min-w-0">
            <span className="block font-semibold leading-snug">{ex.name}</span>
            {line ? (
              <span className="mt-0.5 block text-xs text-fg-muted">{line}</span>
            ) : (
              <span className="mt-0.5 block text-xs italic text-fg-faint">Sem músculos definidos</span>
            )}
            {tags.length > 0 && (
              <span className="mt-1.5 flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span key={t} className="chip !px-2 !py-0.5 !text-[11px] bg-surface-3/70 text-fg-muted">
                    {t}
                  </span>
                ))}
              </span>
            )}
          </span>
          <ChevronRight size={18} strokeWidth={2.25} className="shrink-0 text-fg-faint" />
        </button>
      </div>
      {video && showVideo && (
        <div className="px-4 pb-4">
          <ExerciseVideo video={video} title={ex.name} />
        </div>
      )}
    </li>
  )
}

function Section({
  title,
  exercises,
  onPick,
  videos,
}: {
  title: string
  exercises: Exercise[]
  onPick: (ex: Exercise) => void
  videos: boolean
}) {
  return (
    <section>
      <h2 className="eyebrow mb-2 px-1">{title}</h2>
      <ul className="card overflow-hidden divide-y divide-line/[0.06]">
        {exercises.map((e) => (
          <Row key={e.id} ex={e} onPick={onPick} videos={videos} />
        ))}
      </ul>
    </section>
  )
}

interface Props {
  exercises: Exercise[]
  query: string
  /** Shown first under "Sugeridos" (already ordered). */
  suggested?: Exercise[]
  onPick: (ex: Exercise) => void
  /** Closing action of the list, e.g. "Criar exercício". */
  footer?: ReactNode
  /** Adds a play button that opens each exercise's execution clip under its row. */
  videos?: boolean
}

/** Exercises filtered by name (accents and case ignored): suggestions first, then grouped by main muscle. */
export default function ExerciseList({ exercises, query, suggested = [], onPick, footer, videos = false }: Props) {
  const sug = useMemo(() => suggested.filter((e) => matches(e, query)), [suggested, query])
  const groups = useMemo(() => groupByMainMuscle(exercises.filter((e) => matches(e, query))), [exercises, query])
  return (
    <div className="space-y-5">
      {sug.length > 0 && <Section title="Sugeridos" exercises={sug} onPick={onPick} videos={videos} />}
      {groups.map((g) => (
        <Section key={g.key ?? 'none'} title={g.label} exercises={g.exercises} onPick={onPick} videos={videos} />
      ))}
      {sug.length === 0 && groups.length === 0 && (
        <p className="well px-3 py-4 text-center text-sm text-fg-faint">Nenhum exercício encontrado.</p>
      )}
      {footer}
    </div>
  )
}
