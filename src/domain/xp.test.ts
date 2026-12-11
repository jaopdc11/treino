import { expect, test } from 'vitest'
import { badges, level, totalXp, unlocks } from './xp'
import { session, set } from './fixtures'

test('level curve', () => {
  expect(level(0)).toBe(1)
  expect(level(100)).toBe(2)
  expect(level(400)).toBe(3)
})
test('unlocks by level', () => {
  const u = unlocks(6)
  expect(u.themes).toContain('brasa')
  expect(u.themes).not.toContain('ametista')
  expect(u.titles).toEqual(['Iniciante', 'Constante', 'Disciplinado'])
})
test('totalXp', () => {
  const xp = totalXp({
    sets: [set(), set(), set({ deleted: true })],
    sessions: [session(), session({ id: 'x', finished_at: null }), session({ id: 'h', kind: 'home' })],
    records: 1,
    fullWeeks: 1,
  })
  expect(xp).toBe(2 * 10 + 50 + 100 + 200)
})
test('badges', () => {
  const b = badges({ streak: 30, records: 1, fullWeeks: 0 }).map((x) => x.id)
  expect(b).toEqual(['streak_7', 'streak_30', 'records_1'])
})
