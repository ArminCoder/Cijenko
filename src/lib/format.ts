import type { CountryMeta } from '../../shared/catalog.ts'

let money: Intl.NumberFormat | null = null

export function setLocale(meta: CountryMeta) {
  money = new Intl.NumberFormat(meta.locale, { style: 'currency', currency: meta.currency, minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export const price = (n: number) => (money ? money.format(n) : n.toFixed(2))

/** "2026-11-25" -> "25.11." */
export const shortDate = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${Number(d)}.${Number(m)}.`
}

/** "2026-11-25" -> "25.11.2026." */
export const longDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${Number(d)}.${Number(m)}.${y}.`
}

export const pct = (from: number, to: number) => Math.round(((from - to) / from) * 100)
