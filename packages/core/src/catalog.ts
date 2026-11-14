// Data contract between the importer (writes) and the app (reads).
// Everything the app shows comes from these static JSON files.

export interface ChainMeta {
  slug: string
  name: string
  /** Products from this chain that made it into the catalog. */
  products: number
  /** Date of the newest price list we read for this chain (YYYY-MM-DD). */
  priceDate: string | null
}

export interface CategoryMeta {
  code: string
  name: string
  count: number
}

export interface CountryMeta {
  country: string
  countryName: string
  currency: string
  locale: string
  updatedAt: string
  productCount: number
  chains: ChainMeta[]
  categories: CategoryMeta[]
  source: { name: string; url: string; licence: string }
}

/**
 * One search row per product, kept as a tuple to keep index.json small:
 * [barcode, name, brand, categoryCode, minPrice, maxPrice, chainCount, onSale]
 */
export type IndexRow = [string, string, string, string, number, number, number, 0 | 1]

export interface ChainPrice {
  /** chain slug */
  c: string
  /** regular (shelf) price; lowest across the chain's store formats */
  r: number
  /** highest regular price across formats, only when it differs from r */
  rmax?: number
  /** sale price when a sale is running */
  s?: number
  /** last day of the sale (YYYY-MM-DD) */
  st?: string
  /** effective price today: sale if running, else regular */
  e: number
}

export interface ProductDetail {
  bc: string
  name: string
  brand: string
  unit: string
  cat: string
  prices: ChainPrice[]
  /** chain slug -> [[YYYY-MM-DD, regular price], ...] oldest first */
  hist: Record<string, [string, number][]>
}

export type Shard = Record<string, ProductDetail>

export interface Deal {
  bc: string
  name: string
  cheapest: string
  min: number
  max: number
  /** saving in percent between the most expensive and the cheapest chain */
  pct: number
}

export interface Deals {
  /** same product, biggest gap between chains */
  spread: Deal[]
  /** biggest running sale discounts */
  sales: (Deal & { chain: string; regular: number; sale: number; until?: string })[]
}

export const shardKey = (barcode: string) => barcode.slice(-2).padStart(2, '0')
