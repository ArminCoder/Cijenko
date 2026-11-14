export interface SourceConfig {
  /** short id used in URLs and data files */
  slug: string
  /** name shown to users */
  name: string
  /** dataset id on the open data portal */
  dataset: string
}

export interface CountryConfig {
  country: string
  countryName: string
  currency: string
  locale: string
  source: { name: string; url: string; licence: string }
  excludeCategories: string[]
  sources: SourceConfig[]
}

/** One price line from a retailer price list, after normalising. */
export interface PriceRow {
  chain: string
  /** store format inside the chain, e.g. "Aroma" and "City" */
  format: string
  barcode: string
  name: string
  brand: string
  unit: string
  categoryCode: string
  categoryName: string
  /** price list date, YYYY-MM-DD */
  date: string
  regular: number
  sale: number | null
  saleFrom: string | null
  saleTo: string | null
  vat: number | null
  /** current = valid price list, snapshot = monthly snapshot (history) */
  kind: 'current' | 'snapshot'
}
