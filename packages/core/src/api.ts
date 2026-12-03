// Typed client for the Cijenko API (backend/catalog). Used by the web (server and
// browser) and later by the apps. Field names match the API (snake_case).

import type { ApiFlyer, ApiListingCatalog, ApiListingItem, ApiProvider, ListingKind } from './listings.ts'

export interface ApiConfig {
  country: string
  /** country for the hand-curated categories (Ogrjev, Zdravlje) */
  listings_country: string
  free_history_days: number
  /** while true, the website shows only the coming-soon landing */
  coming_soon: boolean
  /** master switch for ad slots; off until there is real content and traffic (Premium hides ads too) */
  ads_enabled: boolean
}

export interface ApiChain {
  slug: string
  name: string
  products: number
  price_date: string | null
}

export interface ApiCategory {
  code: string
  name: string
  count: number
}

export interface ApiMeta {
  country: string
  country_name: string
  currency: string
  locale: string
  updated_at: string | null
  product_count: number
  chains: ApiChain[]
  categories: ApiCategory[]
  source: { name: string; url: string; licence: string }
}

export interface ApiSearchRow {
  barcode: string
  name: string
  brand: string
  category: string | null
  min_price: number
  max_price: number
  chain_count: number
  on_sale: boolean
}

export interface ApiPage<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface ApiChainPrice {
  chain: string
  chain_name: string
  regular: number
  regular_max: number | null
  sale: number | null
  sale_until: string | null
  effective: number
  price_date: string
}

export interface ApiProduct {
  barcode: string
  name: string
  brand: string
  unit: string
  category: { code: string; name: string } | null
  prices: ApiChainPrice[]
  /** chain slug -> [[YYYY-MM-DD, regular price], ...] oldest first */
  history: Record<string, [string, number][]>
  history_truncated: boolean
}

export interface ApiDeal {
  barcode: string
  name: string
  cheapest: string
  min: string
  max: string
  pct: number
}

export interface ApiSale {
  barcode: string
  name: string
  chain: string
  regular: string
  sale: string
  until: string | null
  pct: number
}

export interface ApiDeals {
  spread: ApiDeal[]
  sales: ApiSale[]
  /** chain slug -> name */
  chains: Record<string, string>
}

export interface ApiBasketPlan {
  per_chain: { chain: string; total: number; missing: string[] }[]
  best_single: { chain: string; total: number; missing: string[] } | null
  split: { total: number; stops: { chain: string; total: number; items: { barcode: string; price: number; qty: number }[] }[] }
  /** barcodes the API does not know */
  unknown: string[]
  /** known products that none of the chosen stores sell */
  unavailable: string[]
}

export interface ApiSitemapRow {
  barcode: string
  name: string
  updated_at: string
}

export interface SearchParams {
  q?: string
  cat?: string
  sale?: boolean
  page?: number
  minChains?: number
}

export class ApiError extends Error {
  readonly status: number
  readonly path: string
  constructor(status: number, path: string) {
    super(`API ${status} on ${path}`)
    this.status = status
    this.path = path
  }
}

type FetchInit = RequestInit & { next?: { revalidate?: number | false; tags?: string[] } }

export interface ApiOptions {
  /** e.g. http://localhost:8000/api/v1 */
  baseUrl: string
  /** extra fetch options for every call (Next.js caching, auth header) */
  init?: FetchInit
  fetch?: typeof fetch
}

export function createApi({ baseUrl, init, fetch: f = fetch }: ApiOptions) {
  const base = baseUrl.replace(/\/$/, '')

  async function get<T>(path: string, extra?: FetchInit): Promise<T> {
    const res = await f(`${base}/${path}`, { ...init, ...extra, headers: { accept: 'application/json', ...init?.headers, ...extra?.headers } })
    if (!res.ok) throw new ApiError(res.status, path)
    return (await res.json()) as T
  }

  return {
    config: (extra?: FetchInit) => get<ApiConfig>('config', extra),
    meta: (country: string, extra?: FetchInit) => get<ApiMeta>(`${country}/meta`, extra),
    deals: (country: string, extra?: FetchInit) => get<ApiDeals>(`${country}/deals`, extra),
    product: (country: string, barcode: string, extra?: FetchInit) => get<ApiProduct>(`${country}/products/${encodeURIComponent(barcode)}`, extra),
    sitemap: (country: string, extra?: FetchInit) => get<ApiSitemapRow[]>(`${country}/sitemap`, extra),
    // hand-curated categories (Ogrjev, Zdravlje)
    listingCatalog: (country: string, kind: ListingKind, extra?: FetchInit) => get<ApiListingCatalog>(`${country}/${kind}/catalog`, extra),
    listingProviders: (country: string, kind: ListingKind, extra?: FetchInit) => get<ApiProvider[]>(`${country}/${kind}/providers`, extra),
    /** grocery chains' current promo catalogs (Akcije hub) */
    akcije: (country: string, extra?: FetchInit) => get<ApiFlyer[]>(`${country}/akcije`, extra),
    listingItem(country: string, kind: ListingKind, code: string, p: { city?: string; delivery?: boolean } = {}, extra?: FetchInit) {
      const qs = new URLSearchParams()
      if (p.city) qs.set('city', p.city)
      if (p.delivery) qs.set('delivery', '1')
      const s = qs.toString()
      return get<ApiListingItem>(`${country}/${kind}/items/${encodeURIComponent(code)}${s ? `?${s}` : ''}`, extra)
    },
    search(country: string, p: SearchParams = {}, extra?: FetchInit) {
      const qs = new URLSearchParams()
      if (p.q) qs.set('q', p.q)
      if (p.cat) qs.set('cat', p.cat)
      if (p.sale) qs.set('sale', '1')
      if (p.page && p.page > 1) qs.set('page', String(p.page))
      if (p.minChains) qs.set('min_chains', String(p.minChains))
      const s = qs.toString()
      return get<ApiPage<ApiSearchRow>>(`${country}/search${s ? `?${s}` : ''}`, extra)
    },
    /** chains: only plan within these stores (the user's favourites) */
    async basketPlan(country: string, items: { barcode: string; qty: number }[], chains?: string[]): Promise<ApiBasketPlan> {
      const res = await f(`${base}/${country}/basket/plan`, {
        ...init,
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', ...init?.headers },
        body: JSON.stringify(chains?.length ? { items, chains } : { items }),
      })
      if (!res.ok) throw new ApiError(res.status, 'basket/plan')
      return (await res.json()) as ApiBasketPlan
    },
  }
}

export type Api = ReturnType<typeof createApi>

/** URL part for a product page: "8600043039788-keks-plazma-400g" */
export function productSlug(barcode: string, name: string): string {
  const words = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'dj')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/, '')
  return words ? `${barcode}-${words}` : barcode
}

/** "8600043039788-keks-plazma-400g" -> "8600043039788" */
export function barcodeFromSlug(slug: string): string | null {
  const m = slug.match(/^(\d{8,14})(?:-|$)/)
  return m ? m[1] : null
}
