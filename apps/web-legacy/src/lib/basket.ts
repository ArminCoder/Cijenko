// Basket storage for the browser. The basket math lives in @cijenko/core.
import type { StoredItem } from '@cijenko/core'

const KEY = 'cijenko.basket.v1'

export function loadBasket(): StoredItem[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as StoredItem[]) : []
  } catch {
    return []
  }
}

export function saveBasket(items: StoredItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items))
  } catch {
    // private mode or storage full: the basket just lives in memory
  }
}
