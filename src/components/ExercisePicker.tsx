import { Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { writeExercise } from '../data/planOps'
import type { Store } from '../data/store'
import { useStoreState } from '../data/useStore'
import { suggestions } from '../domain/catalog'
import type { Exercise } from '../domain/types'
import BackButton from './BackButton'
import ExerciseForm from './ExerciseForm'
import ExerciseList, { SearchField } from './ExerciseList'

interface Props {
  store: Store
  /** Sheet title, e.g. "Trocar exercício" or "Adicionar exercício". */
  title: string
  /** Exercise being replaced: drives the suggestions. */
  replacing?: Exercise | null
  /** Exercises that cannot be chosen (already in today's workout). */
  exclude?: ReadonlySet<string>
  onSelect: (ex: Exercise) => void
  onClose: () => void
}

/** Full-screen sheet over the workout: search, suggestions, every exercise by muscle, and a quick create form. */
export default function ExercisePicker({ store, title, replacing = null, exclude, onSelect, onClose }: Props) {
  const state = useStoreState(store)
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)

  const all = state.plan?.exercises
  const available = useMemo(() => (all ?? []).filter((e) => !exclude?.has(e.id)), [all, exclude])
  const suggested = useMemo(() => suggestions(all ?? [], replacing, exclude), [all, replacing, exclude])

  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-40 flex flex-col bg-canvas animate-enter">
      <div className="ambient" aria-hidden />
      <div
        className="relative z-[1] mx-auto w-full max-w-xl shrink-0 px-4 pb-3 border-b border-line/[0.06]"
        style={{ paddingTop: 'max(1.25rem, calc(var(--safe-top) + 0.75rem))' }}
      >
        <BackButton onClick={creating ? () => setCreating(false) : onClose} />
        <header>
          <div className="eyebrow">{creating ? title : 'Exercícios'}</div>
          <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">{creating ? 'Criar exercício' : title}</h1>
          {replacing && !creating && <p className="mt-1 text-sm text-fg-muted">No lugar de {replacing.name}</p>}
        </header>
        {!creating && (
          <div className="mt-3">
            <SearchField value={query} onChange={setQuery} />
          </div>
        )}
      </div>
      <div className="relative z-[1] flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-xl px-4 pt-4" style={{ paddingBottom: creating ? undefined : 'calc(var(--safe-bottom) + 1.5rem)' }}>
        {creating ? (
          <ExerciseForm
            initial={null}
            initialName={query}
            onCancel={() => setCreating(false)}
            onSubmit={async (ex) => {
              await writeExercise(store, ex)
              onSelect(ex)
            }}
          />
        ) : (
          <>
            <ExerciseList
              exercises={available}
              query={query}
              suggested={suggested}
              onPick={onSelect}
              footer={
                <div className="card p-4">
                  <p className="text-sm text-fg-muted">Não encontrou o exercício? Cadastre-o agora e complete os detalhes depois.</p>
                  <button onClick={() => setCreating(true)} className="btn btn-secondary mt-3 w-full">
                    <Plus size={17} strokeWidth={2.5} />
                    Criar exercício
                  </button>
                </div>
              }
            />
          </>
        )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
