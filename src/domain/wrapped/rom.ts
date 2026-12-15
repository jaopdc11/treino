/**
 * Vertical travel of the external load per repetition, in metres, used only for the
 * "trabalho mecânico (estimativa)" card. Values are rough estimates for an adult of ~1.75 m:
 * free weights use the bar/dumbbell path, machines and cables the weight-stack travel
 * (1:1 pulley assumed), and 45° sleds the vertical component of the sled path.
 * Exercises without an entry (custom ones, bodyweight-only moves) are left out of the estimate.
 */
export const ROM_M: Record<string, number> = {
  // Chest
  barbell_bench_press: 0.4, // bar from chest to lockout
  db_bench_press: 0.4,
  close_grip_bench: 0.38,
  decline_bench_press: 0.35,
  incline_barbell_press: 0.42,
  incline_db_press: 0.42,
  smith_incline_press: 0.42,
  machine_chest_press: 0.4, // stack travel
  incline_machine_press: 0.4,
  db_fly: 0.35, // dumbbell rises in an arc
  cable_fly: 0.5,
  high_cable_fly: 0.5,
  low_cable_fly: 0.5,
  pec_deck: 0.35,
  db_pullover: 0.5,

  // Back
  lat_pulldown: 0.55, // stack travel ≈ hand travel
  wide_pulldown: 0.5,
  neutral_pulldown: 0.55,
  single_arm_pulldown: 0.55,
  straight_arm_pulldown: 0.6,
  seated_row: 0.45,
  single_arm_cable_row: 0.45,
  machine_row: 0.4,
  chest_supported_row: 0.35,
  barbell_row: 0.4,
  one_arm_db_row: 0.4,
  t_bar_row: 0.35,
  shrug: 0.08,
  deadlift: 0.55, // floor to lockout
  romanian_deadlift: 0.45,
  single_leg_rdl: 0.45,
  back_extension_45: 0.3, // plate held at the chest
  cable_pull_through: 0.5,

  // Shoulders
  db_shoulder_press: 0.45,
  machine_shoulder_press: 0.4,
  lateral_raise: 0.5,
  cable_lateral_raise: 0.5,
  machine_lateral_raise: 0.4,
  front_raise: 0.55,
  scaption: 0.5,
  face_pull: 0.4,
  cable_rear_delt_fly: 0.45,
  db_rear_delt_fly: 0.35,
  reverse_pec_deck: 0.35,
  prone_y_raise: 0.3,
  external_rotation: 0.25,
  side_lying_external_rotation: 0.25,

  // Arms
  barbell_curl: 0.45,
  alternating_db_curl: 0.45,
  hammer_curl: 0.45,
  incline_curl: 0.5,
  preacher_curl: 0.4,
  concentration_curl: 0.4,
  cable_curl: 0.45,
  bayesian_curl: 0.5,
  machine_curl: 0.4,
  reverse_curl: 0.4,
  pushdown: 0.35,
  rope_pushdown: 0.4,
  cable_kickback: 0.35,
  overhead_cable_ext: 0.4,
  single_arm_overhead_ext: 0.4,
  db_overhead_ext: 0.4,
  skull_crusher: 0.35,
  triceps_machine: 0.3,

  // Legs
  back_squat: 0.5,
  smith_squat: 0.5,
  goblet_squat: 0.5,
  hack_squat: 0.4, // vertical part of the sled path
  leg_press_45: 0.35, // ~0.5 m sled travel × sin 45°
  single_leg_press: 0.3,
  leg_press: 0.45, // horizontal press: stack travel
  leg_extension: 0.35,
  reclined_leg_ext: 0.35,
  lying_leg_curl: 0.35,
  seated_leg_curl: 0.35,
  standing_leg_curl: 0.3,
  bulgarian_split_squat: 0.4,
  lunge: 0.4,
  reverse_lunge: 0.4,
  step_up: 0.45,
  hip_thrust: 0.25,
  glute_machine: 0.3,
  cable_glute_kickback: 0.35,
  hip_abduction: 0.25,
  hip_adduction: 0.25,
  standing_calf: 0.08,
  single_leg_calf: 0.08,
  smith_calf: 0.08,
  seated_calf: 0.07,
  leg_press_calf: 0.06,

  // Core
  cable_crunch: 0.3,
  machine_crunch: 0.25,
}
