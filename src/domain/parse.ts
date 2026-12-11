/** Parses a kg value typed on a pt-BR keyboard. Returns null for anything invalid. */
export function parseKg(input: string): number | null {
  const t = input.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(t)) return null
  const n = Number(t)
  if (!Number.isFinite(n) || n > 1000) return null
  return n
}
