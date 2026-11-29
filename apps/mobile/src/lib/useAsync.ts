// Tiny data-loading helper: runs an async function, tracks loading/error, and can reload.
import { useCallback, useEffect, useState } from 'react'

export interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: boolean
  errorValue: unknown
  reload: () => void
}

export function useAsync<T>(fn: () => Promise<T>, deps: readonly unknown[]): AsyncState<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorValue, setErrorValue] = useState<unknown>(null)
  const [error, setError] = useState(false)
  const [tick, setTick] = useState(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(false)
    setErrorValue(null)
    run()
      .then((d) => alive && setData(d))
      .catch((e) => {
        if (!alive) return
        setError(true)
        setErrorValue(e)
      })
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [run, tick])

  return { data, loading, error, errorValue, reload: () => setTick((n) => n + 1) }
}
