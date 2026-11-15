'use client'

// The basket lives in the browser (no account needed). One small store that every
// component reads with useSyncExternalStore, so the header count stays in sync.
import type { StoredItem } from '@cijenko/core'
import { useSyncExternalStore } from 'react'

const KEY = 'cijenko.basket.v1'
const listeners = new Set<() => void>()
let cached: StoredItem[] | null = null
const EMPTY: StoredItem[] = []

function read(): StoredItem[] {
  if (cached) return cached
  try {
    cached = JSON.parse(localStorage.getItem(KEY) ?? '[]') as StoredItem[]
  } catch {
    cached = []
  }
  return cached
}

function write(items: StoredItem[]) {
  cached = items
  try {
    localStorage.setItem(KEY, JSON.stringify(items))
  } catch {
    // private mode or storage full: the basket lives in memory for this visit
  }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cached = null
      l()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}

export function useBasket() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY)
  return {
    items,
    count: items.reduce((s, x) => s + x.qty, 0),
    add: (item: { bc: string; name: string }) =>
      write(read().some((x) => x.bc === item.bc) ? read().map((x) => (x.bc === item.bc ? { ...x, qty: x.qty + 1 } : x)) : [...read(), { ...item, qty: 1 }]),
    setQty: (bc: string, qty: number) => write(qty <= 0 ? read().filter((x) => x.bc !== bc) : read().map((x) => (x.bc === bc ? { ...x, qty } : x))),
    clear: () => write([]),
    replace: (next: StoredItem[]) => write(next),
  }
}
