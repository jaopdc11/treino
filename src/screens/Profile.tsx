import { BookOpen, Check, ChevronRight, Dumbbell, Lock, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import BadgeGrid, { BADGE_TOTAL } from '../components/BadgeGrid'
import LevelBadge from '../components/LevelBadge'
import XpBar from '../components/XpBar'
import type { Store } from '../data/store'
import { useStoreState } from '../data/useStore'
import { summary } from '../domain/summary'
import type { ThemeId } from '../domain/xp'
import { clearToken } from '../native/auth'
import { applyTheme, loadTheme, THEME_INFO } from '../theme'
import { Preferences } from '@capacitor/preferences'

const TITLES_ALL = ['Iniciante', 'Constante', 'Disciplinado', 'Veterano', 'Referência do salão']

export default function Profile({
  store,
  today,
  onLogout,
  onSources,
  onExercises,
}: {
  store: Store
  today: string
  onLogout: () => void
  onSources: () => void
  onExercises?: () => void
}) {
  const state = useStoreState(store)
  const sum = summary(state.sessions, state.sets, today, state.skips)
  const [theme, setTheme] = useState<ThemeId>('grafite')
  const [title, setTitle] = useState<string | null>(null)

  useEffect(() => {
    void loadTheme().then(setTheme)
    void Preferences.get({ key: 'title' }).then((r) => setTitle(r.value))
  }, [])

  const current = title && sum.unlocks.titles.includes(title) ? title : sum.unlocks.titles[sum.unlocks.titles.length - 1]

  return (
    <div className="space-y-4 stagger">
      <header className="pt-1">
        <div className="eyebrow">Conta</div>
        <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">Perfil</h1>
      </header>

      <section className="card-hero p-5">
        <div className="flex items-center gap-4">
          <LevelBadge level={sum.level} size={72} />
          <div className="min-w-0">
            <div className="truncate text-xl font-bold tracking-tight">{current}</div>
            <p className="text-sm text-fg-muted">Nível {sum.level} · {sum.xp} XP</p>
          </div>
        </div>
        <div className="mt-4">
          <XpBar progress={sum.progress} label="Progresso para o próximo nível" />
          <div className="mt-1.5 text-xs text-fg-faint">{sum.toNext} XP para o próximo nível</div>
        </div>
      </section>

      <section className="card p-4">
        <h2 className="eyebrow mb-3">Tema</h2>
        <div className="grid grid-cols-5 gap-1.5">
          {(Object.keys(THEME_INFO) as ThemeId[]).map((id) => {
            const t = THEME_INFO[id]
            const unlocked = sum.unlocks.themes.includes(id)
            const on = theme === id
            return (
              <button
                key={id}
                disabled={!unlocked}
                aria-pressed={on}
                onClick={() => {
                  applyTheme(id)
                  setTheme(id)
                }}
                className={`flex flex-col items-center gap-1.5 rounded-2xl px-1 pt-2.5 pb-2 border transition-colors ${
                  on ? 'border-accent/50 bg-accent/10' : 'border-transparent'
                }`}
              >
                <span
                  className={`relative grid place-items-center w-11 h-11 rounded-full transition-transform duration-300 ${on ? 'scale-105' : ''}`}
                  style={{
                    background: unlocked
                      ? `radial-gradient(circle at 35% 30%, rgb(${t.hi}), rgb(${t.accent}) 55%, rgb(${t.soft}) 100%)`
                      : `radial-gradient(circle at 35% 30%, rgb(${t.accent} / 0.35), rgb(${t.soft} / 0.5))`,
                    boxShadow: on
                      ? `0 0 0 2px rgb(var(--surface-1)), 0 0 0 4px rgb(${t.accent}), 0 0 20px rgb(${t.accent} / 0.55)`
                      : 'inset 0 1px 0 rgb(255 255 255 / 0.25)',
                  }}
                >
                  {on && <Check size={18} strokeWidth={3} style={{ color: `rgb(${t.ink})` }} />}
                  {!unlocked && <Lock size={15} strokeWidth={2.5} className="text-fg-muted" />}
                </span>
                <span className={`text-[11px] font-semibold leading-none ${unlocked ? 'text-fg' : 'text-fg-faint'}`}>{t.label}</span>
                {!unlocked && <span className="text-[10px] leading-none text-fg-faint">Nível {t.level}</span>}
              </button>
            )
          })}
        </div>
      </section>

      <section className="card p-4">
        <h2 className="eyebrow mb-3">Título</h2>
        <div className="flex flex-wrap gap-2">
          {TITLES_ALL.map((t) => {
            const unlocked = sum.unlocks.titles.includes(t)
            const on = current === t
            return (
              <button
                key={t}
                disabled={!unlocked}
                aria-pressed={on}
                onClick={() => {
                  setTitle(t)
                  void Preferences.set({ key: 'title', value: t })
                }}
                className={`btn !min-h-[44px] rounded-full border px-4 text-sm ${
                  on ? 'border-accent/60 bg-accent/15 text-accent' : unlocked ? 'border-line/10 bg-surface-3/40 text-fg' : 'border-line/[0.06] text-fg-faint !opacity-60'
                }`}
              >
                {on && <Check size={15} strokeWidth={3} />}
                {!unlocked && <Lock size={13} strokeWidth={2.5} />}
                {t}
              </button>
            )
          })}
        </div>
      </section>

      <section className="card p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="eyebrow">Conquistas</h2>
          <span className="text-xs text-fg-faint">{sum.badges.length} de {BADGE_TOTAL}</span>
        </div>
        <BadgeGrid earned={sum.badges} />
      </section>

      <div className="card overflow-hidden divide-y divide-line/[0.06]">
        {onExercises && (
          <button onClick={onExercises} className="flex w-full items-center gap-3 px-4 min-h-[56px] text-left active:bg-surface-3/40">
            <span className="grid place-items-center w-9 h-9 rounded-xl bg-surface-3/70 text-accent">
              <Dumbbell size={18} strokeWidth={2.25} />
            </span>
            <span className="flex-1 font-medium">Exercícios</span>
            <ChevronRight size={18} strokeWidth={2.25} className="text-fg-faint" />
          </button>
        )}
        <button onClick={onSources} className="flex w-full items-center gap-3 px-4 min-h-[56px] text-left active:bg-surface-3/40">
          <span className="grid place-items-center w-9 h-9 rounded-xl bg-surface-3/70 text-accent">
            <BookOpen size={18} strokeWidth={2.25} />
          </span>
          <span className="flex-1 font-medium">Fontes e referências</span>
          <ChevronRight size={18} strokeWidth={2.25} className="text-fg-faint" />
        </button>
        <button
          onClick={async () => {
            await clearToken()
            onLogout()
          }}
          className="flex w-full items-center gap-3 px-4 min-h-[56px] text-left text-bad active:bg-surface-3/40"
        >
          <span className="grid place-items-center w-9 h-9 rounded-xl bg-bad/10">
            <LogOut size={18} strokeWidth={2.25} />
          </span>
          <span className="flex-1 font-medium">Sair</span>
        </button>
      </div>
    </div>
  )
}
