import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import BackButton from '../components/BackButton'
import ExerciseForm from '../components/ExerciseForm'
import ExerciseList, { SearchField } from '../components/ExerciseList'
import { writeExercise } from '../data/planOps'
import type { Store } from '../data/store'
import { useStoreState } from '../data/useStore'
import type { Exercise } from '../domain/types'

/** Exercise catalog (from Perfil): every exercise by muscle; any of them can be edited, new ones created. */
export default function Exercises({ store, onBack }: { store: Store; onBack: () => void }) {
  const state = useStoreState(store)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null)
  const exercises = state.plan?.exercises ?? []
  const missing = exercises.filter((e) => e.muscles.length === 0).length

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [editing])

  if (editing) {
    const initial = editing === 'new' ? null : editing
    return (
      <div>
        <BackButton onClick={() => setEditing(null)} />
        <header className="pb-4">
          <div className="eyebrow">Exercícios</div>
          <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">{initial ? 'Editar exercício' : 'Criar exercício'}</h1>
        </header>
        <ExerciseForm
          initial={initial}
          initialName={query}
          bottomOffset="calc(var(--nav-h) + var(--safe-bottom))"
          bottomPadding="0.75rem"
          onCancel={() => setEditing(null)}
          onSubmit={async (ex) => {
            await writeExercise(store, ex)
            setEditing(null)
          }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <BackButton onClick={onBack} />
        <header>
          <div className="eyebrow">Perfil</div>
          <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">Exercícios</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {exercises.length} {exercises.length === 1 ? 'exercício cadastrado' : 'exercícios cadastrados'}
            {missing > 0 && ` · ${missing} sem músculos definidos`}
          </p>
        </header>
      </div>
      {state.plan ? (
        <>
          <SearchField value={query} onChange={setQuery} />
          <ExerciseList
            exercises={exercises}
            query={query}
            onPick={setEditing}
            videos
            footer={
              <button onClick={() => setEditing('new')} className="btn btn-secondary w-full h-14 rounded-[22px]">
                <Plus size={17} strokeWidth={2.5} />
                Criar exercício
              </button>
            }
          />
        </>
      ) : (
        <div className="card p-6 text-center text-fg-muted">Aguardando o plano de treino. Conecte-se à internet uma vez.</div>
      )}
    </div>
  )
}
