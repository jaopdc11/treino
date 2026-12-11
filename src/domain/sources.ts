export type SourceKind = 'study' | 'rule_of_thumb'

export interface Source {
  label: string
  url: string | null
  kind: SourceKind
}

export type SourceKey =
  | 'schoenfeld2016'
  | 'refalo2023'
  | 'robinson2023'
  | 'macdougall1985'
  | 'pelland2024'
  | 'pelland2024_session'
  | 'cheuvront2004'
  | 'orsama2014'
  | 'turicchi2020'
  | 'lally2010'
  | 'chaves2020'
  | 'larsen2025'
  | 'andersen2014'
  | 'pedrosa2023'
  | 'maeo2023'
  | 'kubo2019'
  | 'squat_vs_extension'
  | 'larsen2024'
  | 'plotkin2023'
  | 'maeo2021'
  | 'calf_standing_seated'
  | 'wolf_long_length'
  | 'willy2019'
  | 'moon_cuff'
  | 'rule_of_thumb'

export const SOURCES: Record<SourceKey, Source> = {
  schoenfeld2016: {
    label: 'Schoenfeld et al. 2016, intervalo de descanso',
    url: 'https://www.researchgate.net/publication/284711582',
    kind: 'study',
  },
  refalo2023: {
    label: 'Refalo et al. 2023, proximidade da falha (Sports Med)',
    url: 'https://link.springer.com/content/pdf/10.1007/s40279-022-01784-y.pdf',
    kind: 'study',
  },
  robinson2023: {
    label: 'Robinson et al. 2023, meta-regressões de proximidade da falha',
    url: 'https://www.researchgate.net/publication/370837310',
    kind: 'study',
  },
  macdougall1985: {
    label: 'MacDougall et al. 1985, pressão no exercício resistido pesado',
    url: 'https://journals.physiology.org/doi/abs/10.1152/jappl.1985.58.3.785',
    kind: 'study',
  },
  pelland2024: {
    label: 'Pelland et al. 2024, dose-resposta de volume e frequência',
    url: 'https://sportrxiv.org/index.php/server/preprint/view/460',
    kind: 'study',
  },
  pelland2024_session: {
    label: 'Pelland et al., volume por sessão',
    url: 'https://sportrxiv.org/index.php/server/preprint/view/537',
    kind: 'study',
  },
  cheuvront2004: {
    label: 'Cheuvront et al. 2004, variabilidade diária do peso',
    url: 'https://www.researchgate.net/publication/8059006',
    kind: 'study',
  },
  orsama2014: {
    label: 'Orsama et al. 2014, ritmo semanal do peso (Obesity Facts 7(1):36–47)',
    url: 'https://doi.org/10.1159/000356147',
    kind: 'study',
  },
  turicchi2020: {
    label: 'Turicchi et al. 2020, flutuação semanal do peso (PLOS ONE)',
    url: 'https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0232152',
    kind: 'study',
  },
  lally2010: {
    label: 'Lally et al. 2010, formação de hábito',
    url: 'https://doi.org/10.1002/ejsp.674',
    kind: 'study',
  },
  chaves2020: {
    label: 'Chaves et al. 2020, supino inclinado vs. reto',
    url: 'https://digitalcommons.wku.edu/cgi/viewcontent.cgi?article=2804&context=ijes',
    kind: 'study',
  },
  larsen2025: {
    label: 'Larsen et al. 2025, elevação lateral no cabo vs. halter',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12277279/',
    kind: 'study',
  },
  andersen2014: {
    label: 'Andersen et al. 2014, pegada na puxada',
    url: 'https://pubmed.ncbi.nlm.nih.gov/24662157/',
    kind: 'study',
  },
  pedrosa2023: {
    label: 'Pedrosa et al. 2023, amplitude na rosca Scott',
    url: 'https://pdfs.semanticscholar.org/5bcc/9007b8df1e09b77db3a9ec516ca57c843873.pdf',
    kind: 'study',
  },
  maeo2023: {
    label: 'Maeo et al. 2023, tríceps acima da cabeça',
    url: 'https://www.researchgate.net/publication/361956092',
    kind: 'study',
  },
  kubo2019: {
    label: 'Kubo et al. 2019, profundidade do agachamento',
    url: 'https://www.researchgate.net/publication/333950507',
    kind: 'study',
  },
  squat_vs_extension: {
    label: 'Agachamento vs. cadeira extensora (JSCR)',
    url: 'https://www.researchgate.net/publication/396169711',
    kind: 'study',
  },
  larsen2024: {
    label: 'Larsen et al. 2024, ângulo do quadril na extensora',
    url: 'https://www.researchgate.net/publication/380457955',
    kind: 'study',
  },
  plotkin2023: {
    label: 'Plotkin et al. 2023, hip thrust vs. agachamento',
    url: 'https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2023.1279170/full',
    kind: 'study',
  },
  maeo2021: {
    label: 'Maeo et al. 2021, flexora sentada vs. deitada',
    url: 'https://www.researchgate.net/publication/344445943',
    kind: 'study',
  },
  calf_standing_seated: {
    label: 'Panturrilha em pé vs. sentada',
    url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10753835/',
    kind: 'study',
  },
  wolf_long_length: {
    label: 'Wolf et al., treino em comprimento muscular longo',
    url: 'https://sportrxiv.org/index.php/server/preprint/view/423',
    kind: 'study',
  },
  willy2019: {
    label: 'Willy et al. 2019, guideline de dor patelofemoral (JOSPT)',
    url: 'https://www.jospt.org/doi/pdf/10.2519/jospt.2019.0302',
    kind: 'study',
  },
  moon_cuff: {
    label: 'Tratamento não cirúrgico do manguito (protocolo MOON)',
    url: 'https://www.binasss.sa.cr/may23/54.pdf',
    kind: 'study',
  },
  rule_of_thumb: {
    label: 'Regra prática',
    url: null,
    kind: 'rule_of_thumb',
  },
}

export type RuleKey =
  | 'rest'
  | 'rir_target'
  | 'volume_method'
  | 'sets_ramp'
  | 'double_progression'
  | 'weight_average'
  | 'weight_target_rate'
  | 'streak_habit'
  | 'exercise_incline_db_press'
  | 'exercise_incline_machine_press'
  | 'exercise_lateral_raise'
  | 'exercise_overhead_cable_ext'
  | 'exercise_lat_pulldown'
  | 'exercise_neutral_pulldown'
  | 'exercise_preacher_curl'
  | 'exercise_incline_curl'
  | 'exercise_leg_press'
  | 'exercise_bulgarian_split_squat'
  | 'exercise_hip_thrust'
  | 'exercise_reclined_leg_ext'
  | 'exercise_seated_leg_curl'
  | 'exercise_standing_calf'
  | 'exercise_external_rotation'

export const RULE_SOURCES: Record<RuleKey, SourceKey[]> = {
  rest: ['schoenfeld2016'],
  rir_target: ['refalo2023', 'robinson2023', 'macdougall1985'],
  volume_method: ['pelland2024'],
  sets_ramp: ['rule_of_thumb'],
  double_progression: ['rule_of_thumb'],
  weight_average: ['cheuvront2004', 'orsama2014', 'turicchi2020'],
  weight_target_rate: ['rule_of_thumb'],
  streak_habit: ['lally2010'],
  exercise_incline_db_press: ['chaves2020'],
  exercise_incline_machine_press: ['chaves2020'],
  exercise_lateral_raise: ['larsen2025'],
  exercise_overhead_cable_ext: ['maeo2023'],
  exercise_lat_pulldown: ['andersen2014'],
  exercise_neutral_pulldown: ['andersen2014'],
  exercise_preacher_curl: ['pedrosa2023'],
  exercise_incline_curl: ['wolf_long_length'],
  exercise_leg_press: ['kubo2019', 'willy2019'],
  exercise_bulgarian_split_squat: ['kubo2019', 'willy2019'],
  exercise_hip_thrust: ['plotkin2023'],
  exercise_reclined_leg_ext: ['larsen2024', 'squat_vs_extension'],
  exercise_seated_leg_curl: ['maeo2021'],
  exercise_standing_calf: ['calf_standing_seated'],
  exercise_external_rotation: ['moon_cuff'],
}
