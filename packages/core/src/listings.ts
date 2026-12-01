// Types and helpers for the hand-curated categories (Ogrjev, Zdravlje).
// The public reads live on the main Api (see api.ts); reporting a price is a signed-in
// action and lives on the Account api (see account.ts). Field names match the API.

export type ListingKind = 'ogrjev' | 'zdravlje'

export interface ApiProvider {
  slug: string
  name: string
  city: string
  address: string
  phone: string
  website: string
  price_list_url: string
  delivery: boolean
  delivery_note: string
  lat: number | null
  lng: number | null
}

export interface ApiOffer {
  provider: ApiProvider
  price: number
  /** price normalised to the item's compare unit (per tonne / per m3 / per service) */
  compare_price: number
  /** YYYY-MM-DD the price was seen */
  date_seen: string
  source_type: 'seller_site' | 'clinic_site' | 'olx' | 'phone' | 'user_report'
  source_url: string
  note: string
  /** price older than the stale window; the UI greys it out */
  stale: boolean
}

export interface ApiListingItemRow {
  code: string
  name: string
  unit: string
  compare_label: string
  offer_count: number
  min_compare_price: number | null
}

export interface ApiListingCategory {
  code: string
  name: string
  items: ApiListingItemRow[]
}

export interface ApiListingCatalog {
  country: string
  kind: ListingKind
  categories: ApiListingCategory[]
}

export interface ApiListingItem {
  code: string
  name: string
  unit: string
  compare_basis: 'tonne' | 'm3' | 'each'
  compare_label: string
  category: { code: string; name: string }
  offers: ApiOffer[]
}

/** What a user sends to report a price (goes to the admin queue). */
export interface ReportInput {
  country: string
  kind: ListingKind
  item: string
  /** an existing provider slug, or */
  provider?: string
  /** a new provider's name (and optional city) */
  provider_name?: string
  city?: string
  price: number
  date_seen?: string
  source_url?: string
  note?: string
}

/** True when a price seen on `dateSeen` (YYYY-MM-DD) is older than `days` from `on` (default today). */
export function isStale(dateSeen: string, days = 30, on: Date = new Date()): boolean {
  const seen = new Date(`${dateSeen.slice(0, 10)}T00:00:00`)
  const cutoff = new Date(on)
  cutoff.setDate(cutoff.getDate() - days)
  return seen < new Date(cutoff.toISOString().slice(0, 10) + 'T00:00:00')
}

/** A grocery chain's current promo catalog (Akcije hub). Not barcode data. */
export interface ApiFlyer {
  retailer: string
  region: string
  title: string
  url: string
  valid_from: string | null
  valid_to: string | null
}
