import { expect, test } from 'vitest'
import { periodRange } from './period'
import { adherence, dayStates, fullWeeksIn, gymTime, habit, longestStreak, skipsIn } from './presence'
import { skip, state, workout } from './test-util'

const DEC = { kind: 'month', year: 2026, month: 12 } as const

test('home session is shown as home and is not a done day', () => {
  const s = state([workout('2026-12-14'), workout('2026-12-15', [{}], { kind: 'home' })])
  const days = dayStates(s, '2026-12-13', '2026-12-16', '2026-12-16')
  expect(days.map((d) => d.state)).toEqual(['before', 'gym', 'home', 'rest'])
  expect(adherence(s, periodRange(DEC, '2026-12-16'), '2026-12-16')).toEqual({ done: 1, planned: 2 })
})

test('today without a session is pending and not planned yet', () => {
  const s = state([workout('2026-12-14')])
  expect(dayStates(s, '2026-12-15', '2026-12-16', '2026-12-15').map((d) => d.state)).toEqual(['pending', 'future'])
  expect(adherence(s, periodRange(DEC, '2026-12-15'), '2026-12-15')).toEqual({ done: 1, planned: 1 })
})

test('a skipped Tuesday moves to Wednesday: done 5 of 5 planned that week', () => {
  const s = state(
    ['2026-12-14', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19'].map((d) => workout(d)),
    { skips: [skip('2026-12-15')] },
  )
  const r = { from: '2026-12-14', to: '2026-12-20', partial: false }
  expect(adherence(s, r, '2026-12-31')).toEqual({ done: 5, planned: 5 })
  expect(dayStates(s, '2026-12-15', '2026-12-15', '2026-12-31')[0].state).toBe('skipped')
  expect(skipsIn(s, r)).toEqual({ count: 1, reasons: [{ day: '2026-12-15', reason: 'Plantão no trabalho' }] })
  expect(fullWeeksIn(s, r)).toBe(0)
})

test('a period before the app start has no planned days', () => {
  const s = state([workout('2026-12-14')])
  expect(adherence(s, periodRange({ kind: 'month', year: 2026, month: 11 }, '2026-12-20'), '2026-12-20')).toBeNull()
})

test('longest streak survives a reset and counts the larger run', () => {
  // Mon–Tue done, Thu missed (reset), then Fri, Sat, Mon, Tue, Thu done.
  const s = state(['2026-12-14', '2026-12-15', '2026-12-18', '2026-12-19', '2026-12-21', '2026-12-22', '2026-12-24'].map((d) => workout(d)))
  expect(longestStreak(s, periodRange(DEC, '2026-12-31'), '2026-12-31')).toBe(5)
})

test('a streak carried in from the previous month restarts at the period start', () => {
  // Nov 23–28 all five done (5), then Dec 1–2 done: December counts only 2.
  const days = ['2026-11-23', '2026-11-24', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-30', '2026-12-01', '2026-12-03']
  const s = state(days.map((d) => workout(d)))
  expect(longestStreak(s, periodRange(DEC, '2026-12-03'), '2026-12-03')).toBe(2)
})

test('full week counts in the month of its Thursday', () => {
  const s = state(['2026-12-28', '2026-12-29', '2026-12-31', '2027-01-01', '2027-01-02'].map((d) => workout(d)))
  expect(fullWeeksIn(s, periodRange(DEC, '2027-01-10'))).toBe(1)
  expect(fullWeeksIn(s, periodRange({ kind: 'month', year: 2027, month: 1 }, '2027-01-10'))).toBe(0)
})

test('habit: most frequent weekday and median local start time', () => {
  const s = state([
    workout('2026-12-14', [{}], { started_at: '2026-12-14T22:00:00Z' }), // Mon 19:00 local
    workout('2026-12-21', [{}], { started_at: '2026-12-21T22:10:00Z' }), // Mon 19:10
    workout('2026-12-15', [{}], { started_at: '2026-12-15T21:40:00Z' }), // Tue 18:40
  ])
  expect(habit(s, periodRange(DEC, '2026-12-31'))).toEqual({ weekday: 1, time: '19:00', sessions: 3 })
})

test('session crossing midnight counts on its local start day', () => {
  // 23:50 Fri local = 02:50Z Sat
  const s = state([workout('2026-12-19', [{}], { started_at: '2026-12-19T02:50:00Z', finished_at: '2026-12-19T03:50:00Z' })])
  expect(dayStates(s, '2026-12-18', '2026-12-18', '2026-12-31')[0].state).toBe('gym')
  expect(gymTime(s, periodRange(DEC, '2026-12-31'))).toEqual({ hours: 1, longest: { minutes: 60, day: '2026-12-18' } })
})
