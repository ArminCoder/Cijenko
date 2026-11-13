import type { CategoryMeta, ChainPrice, CountryMeta, Deal, Deals, IndexRow, ProductDetail } from '../shared/catalog.ts'
import { normaliseKey } from './parse.ts'
import type { CountryConfig, PriceRow } from './types.ts'

export interface Catalog {
  meta: CountryMeta
  index: IndexRow[]
  products: Map<string, ProductDetail>
  deals: Deals
}

export interface AggregateOptions {
  /** YYYY-MM-DD; decides which sales are still running */
  today: string
  /** a product needs prices from this many chains to be listed */
  minChains: number
  /** gaps above this percent are almost always a wrong match (pack sizes), not a deal */
  maxDealPct?: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Remove chain-internal noise: "#12", "-STAND.-VAR.", double spaces. */
export function cleanName(name: string): string {
  return name
    .replace(/#\S*/g, '')
    .replace(/-?STAND\.?-?VAR\.?/gi, '')
    .replace(/^"+|"+$/g, '')
    .replace(/""/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

/** "KEKS PLAZMA 400G" -> "Keks plazma 400g"; mixed-case names stay as they are. */
export function prettyName(name: string, brand: string): string {
  const letters = name.replace(/[^\p{L}]/gu, '')
  if (!letters || letters !== letters.toUpperCase()) return name
  let out = name.toLowerCase()
  out = out.charAt(0).toUpperCase() + out.slice(1)
  for (const word of brand.split(/\s+/).filter((w) => w.length > 1)) {
    const re = new RegExp(`(^|[^\\p{L}])(${escapeRe(word.toLowerCase())})(?=$|[^\\p{L}])`, 'gu')
    out = out.replace(re, (_m, pre: string, w: string) => pre + w.charAt(0).toUpperCase() + w.slice(1))
  }
  return out
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function mostCommon<T>(items: T[]): T | undefined {
  const counts = new Map<T, number>()
  for (const it of items) counts.set(it, (counts.get(it) ?? 0) + 1)
  let best: T | undefined
  let bestN = 0
  for (const [it, n] of counts) if (n > bestN) [best, bestN] = [it, n]
  return best
}

/**
 * Most chains agree on the name -> take it. On a tie prefer a name that has the
 * brand as a word and a pack size, because some chains break words ("BAR ILLA").
 */
export function pickName(names: string[], brand: string): string | undefined {
  const votes = new Map<string, number>()
  for (const n of names) votes.set(n, (votes.get(n) ?? 0) + 1)
  const b = brand.toLowerCase()
  const score = (n: string) => {
    const low = n.toLowerCase()
    return (
      (votes.get(n) ?? 0) * 10 +
      (b && new RegExp(`(^|[^\\p{L}])${escapeRe(b)}($|[^\\p{L}])`, 'u').test(low) ? 3 : 0) +
      (/\d+([.,]\d+)?\s?(g|gr|kg|ml|l|kom)\b/i.test(n) ? 2 : 0)
    )
  }
  let best: string | undefined
  let bestScore = -1
  for (const n of votes.keys()) {
    const sc = score(n)
    if (sc > bestScore) [best, bestScore] = [n, sc]
  }
  return best
}

const saleRunning = (r: PriceRow, today: string) => r.sale != null && (!r.saleTo || r.saleTo >= today) && (!r.saleFrom || r.saleFrom <= today)

export function aggregate(rows: PriceRow[], config: CountryConfig, opts: AggregateOptions): Catalog {
  const excluded = new Set(config.excludeCategories.map(normaliseKey))

  // barcode -> chain -> rows
  const byProduct = new Map<string, Map<string, PriceRow[]>>()
  const chainDates = new Map<string, string>()
  for (const r of rows) {
    if (excluded.has(normaliseKey(r.categoryName))) continue
    let chains = byProduct.get(r.barcode)
    if (!chains) byProduct.set(r.barcode, (chains = new Map()))
    let list = chains.get(r.chain)
    if (!list) chains.set(r.chain, (list = []))
    list.push(r)
    if (r.date && r.date > (chainDates.get(r.chain) ?? '')) chainDates.set(r.chain, r.date)
  }

  const products = new Map<string, ProductDetail>()
  const catNames = new Map<string, string[]>()

  for (const [barcode, chains] of byProduct) {
    const prices: ChainPrice[] = []
    const hist: ProductDetail['hist'] = {}
    const names: string[] = []
    const brands: string[] = []
    const units: string[] = []
    const cats: string[] = []

    for (const [chain, list] of chains) {
      const current = list.filter((r) => r.kind === 'current')
      const pool = current.length ? current : list
      const latest = pool.reduce((d, r) => (r.date > d ? r.date : d), '')
      const now = pool.filter((r) => r.date === latest)

      const regulars = now.map((r) => r.regular)
      const r = Math.min(...regulars)
      const rmax = Math.max(...regulars)
      const running = now.filter((x) => saleRunning(x, opts.today))
      const best = running.sort((a, b) => a.sale! - b.sale!)[0]
      const price: ChainPrice = { c: chain, r: round2(r), e: round2(best ? Math.min(best.sale!, r) : r) }
      if (rmax !== r) price.rmax = round2(rmax)
      if (best) {
        price.s = round2(best.sale!)
        if (best.saleTo) price.st = best.saleTo
      }
      prices.push(price)

      const byDate = new Map<string, number>()
      for (const x of list) {
        if (!x.date) continue
        byDate.set(x.date, Math.min(byDate.get(x.date) ?? Infinity, x.regular))
      }
      const points = [...byDate].sort((a, b) => a[0].localeCompare(b[0])).map(([d, p]) => [d, round2(p)] as [string, number])
      if (points.length > 1) hist[chain] = points

      // one vote per chain, not per store format, so a chain with many formats does not win the name
      names.push(...new Set(now.map((x) => cleanName(x.name))))
      for (const x of now) {
        if (x.brand) brands.push(x.brand.trim())
        if (x.unit) units.push(x.unit)
        if (x.categoryCode) {
          cats.push(x.categoryCode)
          const n = catNames.get(x.categoryCode) ?? []
          n.push(x.categoryName)
          catNames.set(x.categoryCode, n)
        }
      }
    }

    if (prices.length < opts.minChains) continue
    prices.sort((a, b) => a.e - b.e)
    const brand = mostCommon(brands) ?? ''
    products.set(barcode, {
      bc: barcode,
      name: prettyName(pickName(names, brand) ?? barcode, brand),
      brand,
      unit: mostCommon(units) ?? '',
      cat: mostCommon(cats) ?? '',
      prices,
      hist,
    })
  }

  // ---- index, categories, chains
  const index: IndexRow[] = []
  const catCount = new Map<string, number>()
  const chainCount = new Map<string, number>()
  for (const p of products.values()) {
    const eff = p.prices.map((x) => x.e)
    index.push([p.bc, p.name, p.brand, p.cat, Math.min(...eff), Math.max(...eff), p.prices.length, p.prices.some((x) => x.s != null) ? 1 : 0])
    catCount.set(p.cat, (catCount.get(p.cat) ?? 0) + 1)
    for (const x of p.prices) chainCount.set(x.c, (chainCount.get(x.c) ?? 0) + 1)
  }
  index.sort((a, b) => b[6] - a[6] || a[1].localeCompare(b[1], 'sr'))

  const categories: CategoryMeta[] = [...catCount]
    .filter(([code]) => code)
    .map(([code, count]) => ({ code, name: mostCommon(catNames.get(code) ?? []) ?? code, count }))
    .sort((a, b) => Number(a.code) - Number(b.code) || a.name.localeCompare(b.name))

  const meta: CountryMeta = {
    country: config.country,
    countryName: config.countryName,
    currency: config.currency,
    locale: config.locale,
    updatedAt: new Date().toISOString(),
    productCount: products.size,
    chains: config.sources
      .filter((s) => chainCount.has(s.slug))
      .map((s) => ({ slug: s.slug, name: s.name, products: chainCount.get(s.slug) ?? 0, priceDate: chainDates.get(s.slug) ?? null }))
      .sort((a, b) => b.products - a.products),
    categories,
    source: config.source,
  }

  return { meta, index, products, deals: buildDeals(products, opts.maxDealPct ?? 70) }
}

function buildDeals(products: Map<string, ProductDetail>, maxPct: number): Deals {
  const spread: Deal[] = []
  const sales: Deals['sales'] = []
  for (const p of products.values()) {
    const eff = p.prices.map((x) => x.e)
    const min = Math.min(...eff)
    const max = Math.max(...eff)
    const pct = Math.round(((max - min) / max) * 100)
    if (p.prices.length >= 3 && pct >= 5 && pct <= maxPct) {
      spread.push({ bc: p.bc, name: p.name, cheapest: p.prices[0].c, min, max, pct })
    }
    for (const x of p.prices) {
      if (x.s == null) continue
      const sp = Math.round(((x.r - x.s) / x.r) * 100)
      if (sp < 5 || sp > maxPct) continue
      sales.push({ bc: p.bc, name: p.name, cheapest: p.prices[0].c, min, max, pct: sp, chain: x.c, regular: x.r, sale: x.s, until: x.st })
    }
  }
  spread.sort((a, b) => b.pct - a.pct || b.max - b.min - (a.max - a.min))
  sales.sort((a, b) => b.pct - a.pct)
  return { spread: spread.slice(0, 60), sales: sales.slice(0, 60) }
}
