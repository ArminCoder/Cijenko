import { moneyFormatter, type CountryMeta } from '@cijenko/core'

export { longDate, pct, shortDate } from '@cijenko/core'

let money: ((n: number) => string) | null = null

export function setLocale(meta: CountryMeta) {
  money = moneyFormatter(meta.locale, meta.currency)
}

export const price = (n: number) => (money ? money(n) : n.toFixed(2))
