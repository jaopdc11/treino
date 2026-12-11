import { BookOpen, ExternalLink, Lightbulb } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { RULE_SOURCES, SOURCES, type RuleKey } from '../domain/sources'

const RULE_LABEL: Record<RuleKey, string> = {
  rest: 'Descanso entre séries',
  rir_target: 'Repetições em reserva (proximidade da falha)',
  volume_method: 'Contagem de volume semanal por músculo',
  sets_ramp: 'Progressão de 2 para 3 séries',
  double_progression: 'Dupla progressão de carga',
  weight_average: 'Média móvel do peso corporal',
  weight_target_rate: 'Meta de variação semanal do peso',
  streak_habit: 'Sequência e formação de hábito',
  exercise_incline_db_press: 'Supino inclinado com halteres',
  exercise_incline_machine_press: 'Supino inclinado na máquina',
  exercise_lateral_raise: 'Elevação lateral',
  exercise_overhead_cable_ext: 'Extensão de tríceps acima da cabeça',
  exercise_lat_pulldown: 'Puxada aberta',
  exercise_neutral_pulldown: 'Puxada com pegada neutra',
  exercise_preacher_curl: 'Rosca Scott',
  exercise_incline_curl: 'Rosca inclinada',
  exercise_leg_press: 'Leg press',
  exercise_bulgarian_split_squat: 'Agachamento búlgaro',
  exercise_hip_thrust: 'Elevação pélvica',
  exercise_reclined_leg_ext: 'Cadeira extensora reclinada',
  exercise_seated_leg_curl: 'Flexora sentada',
  exercise_standing_calf: 'Panturrilha em pé',
  exercise_external_rotation: 'Rotação externa do ombro',
}

function open(url: string) {
  window.open(url, '_blank')
}

export default function Sources({ focus }: { focus?: RuleKey | null }) {
  const ref = useRef<HTMLLIElement | null>(null)
  useEffect(() => ref.current?.scrollIntoView?.({ block: 'start' }), [focus])
  return (
    <div className="space-y-4">
      <header>
        <div className="eyebrow">Base científica</div>
        <h1 className="mt-0.5 text-[26px] font-bold tracking-tight">Fontes</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Cada regra aplicada pelo aplicativo está ligada ao estudo que a sustenta. Quando não há estudo, a regra é indicada como prática.
        </p>
      </header>
      <ul className="space-y-3">
        {(Object.keys(RULE_SOURCES) as RuleKey[]).map((rule) => {
          const on = rule === focus
          return (
            <li
              key={rule}
              ref={on ? ref : undefined}
              className={`${on ? 'card-hero' : 'card'} p-4 scroll-mt-4`}
            >
              <h2 className="flex items-start gap-2.5 font-semibold leading-snug">
                <span className={`grid place-items-center w-8 h-8 shrink-0 rounded-xl ${on ? 'bg-accent text-accent-ink' : 'bg-surface-3/70 text-accent'}`}>
                  <BookOpen size={16} strokeWidth={2.25} />
                </span>
                <span className="pt-1">{RULE_LABEL[rule]}</span>
              </h2>
              <ul className="mt-3 space-y-1.5">
                {RULE_SOURCES[rule].map((k) => {
                  const s = SOURCES[k]
                  return (
                    <li key={k} className="text-sm">
                      {s.kind === 'rule_of_thumb' ? (
                        <span className="chip border border-line/10 bg-surface-3/60 text-fg-muted">
                          <Lightbulb size={12} strokeWidth={2.5} />
                          Regra prática
                        </span>
                      ) : (
                        <button
                          onClick={() => s.url && open(s.url)}
                          className="well flex w-full min-h-[44px] items-center gap-3 px-3 py-2 text-left transition-colors active:bg-surface-3/50"
                        >
                          <span className="flex-1 text-fg">{s.label}</span>
                          <ExternalLink size={15} strokeWidth={2.25} className="shrink-0 text-accent" />
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
