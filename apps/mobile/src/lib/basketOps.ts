// Pure basket operations, kept apart from the React store so they can be unit tested.
import type { StoredItem } from '@cijenko/core'

export const addItem = (items: StoredItem[], item: { bc: string; name: string }): StoredItem[] =>
  items.some((x) => x.bc === item.bc) ? items.map((x) => (x.bc === item.bc ? { ...x, qty: x.qty + 1 } : x)) : [...items, { ...item, qty: 1 }]

export const setItemQty = (items: StoredItem[], bc: string, qty: number): StoredItem[] =>
  qty <= 0 ? items.filter((x) => x.bc !== bc) : items.map((x) => (x.bc === bc ? { ...x, qty } : x))

export const removeItem = (items: StoredItem[], bc: string): StoredItem[] => items.filter((x) => x.bc !== bc)

export const totalCount = (items: StoredItem[]): number => items.reduce((sum, x) => sum + x.qty, 0)
