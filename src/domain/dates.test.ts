import { expect, test } from 'vitest'
import { addDays, isoWeekday, localDay } from './dates'

test('localDay uses America/Sao_Paulo', () => {
  expect(localDay('2026-12-12T02:30:00Z')).toBe('2026-12-11')
  expect(localDay('2026-12-12T12:00:00Z')).toBe('2026-12-12')
})
test('isoWeekday and addDays', () => {
  expect(isoWeekday('2026-12-12')).toBe(6)
  expect(isoWeekday('2026-12-13')).toBe(7)
  expect(isoWeekday('2026-12-14')).toBe(1)
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2026-12-14', -1)).toBe('2026-12-13')
})
