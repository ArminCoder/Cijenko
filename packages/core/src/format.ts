// Price and date formatting shared by web and apps.

export function moneyFormatter(locale: string, currency: string): (n: number) => string {
  const f = new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return (n) => f.format(n)
}

/** "2026-11-25" -> "25.11." */
export const shortDate = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${Number(d)}.${Number(m)}.`
}

/** "2026-11-25" or a full timestamp -> "25.11.2026." */
export const longDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${Number(d)}.${Number(m)}.${y}.`
}

/** percent saved going from `from` down to `to`, rounded */
export const pct = (from: number, to: number) => Math.round(((from - to) / from) * 100)
