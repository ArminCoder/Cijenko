import { shardKey, type CountryMeta, type Deals, type IndexRow, type ProductDetail, type Shard } from '../../shared/catalog.ts'

export const COUNTRY = import.meta.env.VITE_COUNTRY ?? 'rs'
const BASE = `${import.meta.env.BASE_URL}data/${COUNTRY}`

const cache = new Map<string, Promise<unknown>>()

function getJson<T>(path: string): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined
  if (!p) {
    p = fetch(`${BASE}/${path}`).then((r) => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`)
      return r.json() as Promise<T>
    })
    p.catch(() => cache.delete(path))
    cache.set(path, p)
  }
  return p
}

export const loadMeta = () => getJson<CountryMeta>('meta.json')
export const loadIndex = () => getJson<IndexRow[]>('index.json')
export const loadDeals = () => getJson<Deals>('deals.json')

export async function loadProduct(bc: string): Promise<ProductDetail | null> {
  const shard = await getJson<Shard>(`p/${shardKey(bc)}.json`)
  return shard[bc] ?? null
}

export async function loadProducts(bcs: string[]): Promise<Map<string, ProductDetail>> {
  const found = await Promise.all(bcs.map((bc) => loadProduct(bc).catch(() => null)))
  return new Map(found.filter((p): p is ProductDetail => p != null).map((p) => [p.bc, p]))
}

// ---- search

export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'dj')

const folded = new WeakMap<IndexRow, string>()
const haystack = (row: IndexRow) => {
  let h = folded.get(row)
  if (h === undefined) folded.set(row, (h = fold(`${row[1]} ${row[2]} ${row[0]}`)))
  return h
}

export interface SearchOptions {
  category?: string
  onSale?: boolean
  limit?: number
}

/** Every word must match (name, brand or barcode). Names that start with the query rank first. */
export function search(index: IndexRow[], query: string, opts: SearchOptions = {}): IndexRow[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  const out: [IndexRow, number][] = []
  for (const row of index) {
    if (opts.category && row[3] !== opts.category) continue
    if (opts.onSale && !row[7]) continue
    if (words.length) {
      const h = haystack(row)
      if (!words.every((w) => h.includes(w))) continue
    }
    const starts = words.length && fold(row[1]).startsWith(words[0]) ? 1 : 0
    out.push([row, starts * 100 + row[6]])
  }
  out.sort((a, b) => b[1] - a[1])
  return out.slice(0, opts.limit ?? 60).map((x) => x[0])
}
