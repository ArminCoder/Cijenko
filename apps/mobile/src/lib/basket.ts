// The basket lives on the phone and needs no account, like the website's. One small
// store that every screen reads with useSyncExternalStore, persisted through kv so it
// survives a restart once a real storage backend is wired in.
import type { StoredItem } from '@cijenko/core'
import { useSyncExternalStore } from 'react'

import { addItem, removeItem, setItemQty, totalCount } from './basketOps'
import { kv } from './kv'

const KEY = 'cijenko.basket.v1'
let items: StoredItem[] = []
let hydrated = false
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((l) => l())

async function persist() {
  try {
    await kv.set(KEY, JSON.stringify(items))
  } catch {
    // out of space / no backend: the basket lives in memory for this run
  }
}

/** Load the saved basket once on app start. */
export async function hydrateBasket(): Promise<void> {
  if (hydrated) return
  hydrated = true
  try {
    const raw = await kv.get(KEY)
    if (raw) items = JSON.parse(raw) as StoredItem[]
  } catch {
    items = []
  }
  emit()
}

function set(next: StoredItem[]) {
  items = next
  emit()
  void persist()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
const snapshot = () => items

export function useBasket() {
  const list = useSyncExternalStore(subscribe, snapshot, snapshot)
  return {
    items: list,
    count: totalCount(list),
    has: (bc: string) => list.some((x) => x.bc === bc),
    add: (item: { bc: string; name: string }) => set(addItem(items, item)),
    setQty: (bc: string, qty: number) => set(setItemQty(items, bc, qty)),
    remove: (bc: string) => set(removeItem(items, bc)),
    clear: () => set([]),
    replace: (next: StoredItem[]) => set(next),
  }
}
