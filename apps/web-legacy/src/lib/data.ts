import { shardKey, type CountryMeta, type Deals, type IndexRow, type ProductDetail, type Shard } from '@cijenko/core'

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

export { search, fold } from '@cijenko/core'
