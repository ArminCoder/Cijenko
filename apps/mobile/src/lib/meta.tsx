// Loads which country to show (GET /api/v1/config) and that country's meta once on
// start, and shares the money formatter. The country is never hard-coded: switching to
// BiH is a server setting the app simply reads.
import { moneyFormatter, type ApiMeta } from '@cijenko/core'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

import { api } from './api'

interface MetaValue {
  country: string
  meta: ApiMeta
  price: (n: number) => string
}

const Ctx = createContext<MetaValue | null>(null)

export function MetaProvider({
  children,
  fallback,
}: {
  children: ReactNode
  fallback: (state: { loading: boolean; error: boolean; retry: () => void }) => ReactNode
}) {
  const [value, setValue] = useState<MetaValue | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    setError(false)
    ;(async () => {
      try {
        const country = (await api.config()).country
        const meta = await api.meta(country)
        if (alive) setValue({ country, meta, price: moneyFormatter(meta.locale, meta.currency) })
      } catch {
        if (alive) setError(true)
      }
    })()
    return () => {
      alive = false
    }
  }, [attempt])

  if (!value) return <>{fallback({ loading: !error, error, retry: () => setAttempt((n) => n + 1) })}</>
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useMeta(): MetaValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('useMeta must be used inside MetaProvider')
  return v
}
