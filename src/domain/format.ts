export function fmtKg(n: number, digits = 1): string {
  return n.toFixed(digits).replace('.', ',')
}

export function fmtSigned(n: number, digits = 1): string {
  return `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(digits).replace('.', ',')}`
}
