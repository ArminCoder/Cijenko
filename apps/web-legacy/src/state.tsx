import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { CountryMeta, IndexRow } from '@cijenko/core'
import type { StoredItem } from '@cijenko/core'
import { loadBasket, saveBasket } from './lib/basket.ts'
import { loadIndex, loadMeta } from './lib/data.ts'
import { setLocale } from './lib/format.ts'

interface AppState {
  meta: CountryMeta | null
  index: IndexRow[] | null
  error: boolean
  chainName: (slug: string) => string
  basket: StoredItem[]
  addToBasket: (item: { bc: string; name: string }) => void
  setQty: (bc: string, qty: number) => void
  clearBasket: () => void
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<CountryMeta | null>(null)
  const [index, setIndex] = useState<IndexRow[] | null>(null)
  const [error, setError] = useState(false)
  const [basket, setBasket] = useState<StoredItem[]>(loadBasket)

  useEffect(() => {
    loadMeta()
      .then((m) => {
        setLocale(m)
        setMeta(m)
      })
      .catch(() => setError(true))
    loadIndex()
      .then(setIndex)
      .catch(() => setError(true))
  }, [])

  useEffect(() => saveBasket(basket), [basket])

  const names = useMemo(() => new Map(meta?.chains.map((c) => [c.slug, c.name])), [meta])
  const chainName = useCallback((slug: string) => names.get(slug) ?? slug, [names])

  const addToBasket = useCallback(
    (item: { bc: string; name: string }) =>
      setBasket((b) => (b.some((x) => x.bc === item.bc) ? b.map((x) => (x.bc === item.bc ? { ...x, qty: x.qty + 1 } : x)) : [...b, { ...item, qty: 1 }])),
    [],
  )
  const setQty = useCallback(
    (bc: string, qty: number) => setBasket((b) => (qty <= 0 ? b.filter((x) => x.bc !== bc) : b.map((x) => (x.bc === bc ? { ...x, qty } : x)))),
    [],
  )
  const clearBasket = useCallback(() => setBasket([]), [])

  return <Ctx.Provider value={{ meta, index, error, chainName, basket, addToBasket, setQty, clearBasket }}>{children}</Ctx.Provider>
}

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp outside AppProvider')
  return v
}
