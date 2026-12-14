import { expect, test } from 'vitest'
import { streak } from './streak'
import { session, set } from './fixtures'

function done(id: string, startedAt: string, extra = {}) {
  return {
    s: session({ id, started_at: startedAt, finished_at: startedAt, ...extra }),
    st: set({ session_id: id }),
  }
}
function pack(items: ReturnType<typeof done>[]) {
  return { sessions: items.map((i) => i.s), sets: items.map((i) => i.st) }
}
const sat = done('sat', '2026-12-12T15:00:00Z')
const mon = done('mon', '2026-12-14T15:00:00Z')
const tue = done('tue', '2026-12-15T15:00:00Z')

test('Sat, Sun rest, Mon, Tue, Wed rest, today Thu pending is 3 (rest days do not add)', () => {
  const { sessions, sets } = pack([sat, mon, tue])
  const r = streak(sessions, sets, '2026-12-17')
  expect(r.count).toBe(3)
  expect(r.week.map((d) => d.state)).toEqual(['done', 'done', 'rest', 'pending', 'future', 'future', 'future'])
})
test('a missed Tuesday resets to 0 and a rest day alone does not restart', () => {
  const { sessions, sets } = pack([sat, mon])
  const r = streak(sessions, sets, '2026-12-17')
  expect(r.count).toBe(0)
  expect(r.week[1].state).toBe('missed')
})
test('session crossing midnight counts for its start day', () => {
  // 23:50 Fri local = 02:50Z Sat
  const fri = done('fri', '2026-12-12T02:50:00Z', { finished_at: '2026-12-12T03:40:00Z' })
  const { sessions, sets } = pack([fri])
  const r = streak(sessions, sets, '2026-12-11')
  expect(r.week.find((d) => d.day === '2026-12-11')?.state).toBe('done')
})
test('home session does not count', () => {
  const { sessions, sets } = pack([done('h', '2026-12-14T15:00:00Z', { kind: 'home' })])
  const r = streak(sessions, sets, '2026-12-14')
  expect(r.count).toBe(0)
  expect(r.week[0].state).toBe('pending')
})
test('unfinished session does not count', () => {
  const { sessions, sets } = pack([done('u', '2026-12-14T15:00:00Z', { finished_at: null })])
  expect(streak(sessions, sets, '2026-12-14').count).toBe(0)
})
test('session without sets does not count', () => {
  const s = session({ id: 'e', started_at: '2026-12-14T15:00:00Z' })
  expect(streak([s], [], '2026-12-14').count).toBe(0)
})
test('a rest day alone does not add to the count', () => {
  const { sessions, sets } = pack([sat])
  expect(streak(sessions, sets, '2026-12-13').count).toBe(1)
})
test('count is 0 with no sessions', () => {
  expect(streak([], [], '2026-12-14').count).toBe(0)
})
