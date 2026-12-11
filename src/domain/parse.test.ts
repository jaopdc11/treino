import { expect, test } from 'vitest'
import { parseKg } from './parse'

test('parseKg accepts comma and dot decimals and whitespace', () => {
  expect(parseKg('22,5')).toBe(22.5)
  expect(parseKg('22.5')).toBe(22.5)
  expect(parseKg('  40 ')).toBe(40)
})
test('parseKg rejects garbage', () => {
  for (const bad of ['', 'abc', '-5', '1001', '1,2,3', '22,5kg', ' ']) expect(parseKg(bad)).toBeNull()
})
