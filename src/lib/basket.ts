import type { ChainPrice } from '../../shared/catalog.ts'

export interface BasketItem {
  bc: string
  name: string
  qty: number
  prices: ChainPrice[]
}

export interface ChainTotal {
  chain: string
  total: number
  /** barcodes this chain does not sell */
  missing: string[]
}

export interface BasketPlan {
  /** every chain that sells at least one item, cheapest complete basket first */
  perChain: ChainTotal[]
  /** cheapest chain that has everything, if any */
  bestSingle: ChainTotal | null
  /** buy each item where it is cheapest */
  split: { total: number; stops: { chain: string; items: { bc: string; price: number; qty: number }[]; total: number }[] }
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function planBasket(items: BasketItem[]): BasketPlan {
  const chains = new Set(items.flatMap((i) => i.prices.map((p) => p.c)))
  const perChain: ChainTotal[] = [...chains].map((chain) => {
    let total = 0
    const missing: string[] = []
    for (const item of items) {
      const p = item.prices.find((x) => x.c === chain)
      if (p) total += p.e * item.qty
      else missing.push(item.bc)
    }
    return { chain, total: round2(total), missing }
  })
  perChain.sort((a, b) => a.missing.length - b.missing.length || a.total - b.total)
  const bestSingle = perChain.find((c) => c.missing.length === 0) ?? null

  const stops = new Map<string, { bc: string; price: number; qty: number }[]>()
  for (const item of items) {
    if (!item.prices.length) continue
    const cheapest = item.prices.reduce((a, b) => (b.e < a.e ? b : a))
    const list = stops.get(cheapest.c) ?? []
    list.push({ bc: item.bc, price: cheapest.e, qty: item.qty })
    stops.set(cheapest.c, list)
  }
  const splitStops = [...stops]
    .map(([chain, list]) => ({ chain, items: list, total: round2(list.reduce((s, x) => s + x.price * x.qty, 0)) }))
    .sort((a, b) => b.total - a.total)

  return {
    perChain,
    bestSingle,
    split: { total: round2(splitStops.reduce((s, x) => s + x.total, 0)), stops: splitStops },
  }
}

// ---- persistence (per browser, best effort)

const KEY = 'cijenko.basket.v1'

export interface StoredItem {
  bc: string
  name: string
  qty: number
}

export function loadBasket(): StoredItem[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as StoredItem[]) : []
  } catch {
    return []
  }
}

export function saveBasket(items: StoredItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items))
  } catch {
    // private mode or storage full: the basket just lives in memory
  }
}
