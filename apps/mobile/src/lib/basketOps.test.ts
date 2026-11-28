import type { StoredItem } from '@cijenko/core'
import { describe, expect, it } from 'vitest'

import { addItem, removeItem, setItemQty, totalCount } from './basketOps'

const plazma = { bc: '111', name: 'Plazma' }
const milk = { bc: '222', name: 'Mlijeko' }

describe('basket operations', () => {
  it('adds a new item with qty 1', () => {
    expect(addItem([], plazma)).toEqual([{ bc: '111', name: 'Plazma', qty: 1 }])
  })

  it('bumps qty when the item is already in the basket', () => {
    const items: StoredItem[] = [{ bc: '111', name: 'Plazma', qty: 2 }]
    expect(addItem(items, plazma)).toEqual([{ bc: '111', name: 'Plazma', qty: 3 }])
  })

  it('sets a quantity and removes the item when it reaches zero', () => {
    const items: StoredItem[] = [{ bc: '111', name: 'Plazma', qty: 2 }]
    expect(setItemQty(items, '111', 5)).toEqual([{ bc: '111', name: 'Plazma', qty: 5 }])
    expect(setItemQty(items, '111', 0)).toEqual([])
    expect(setItemQty(items, '111', -1)).toEqual([])
  })

  it('removes an item and counts the rest', () => {
    const items: StoredItem[] = [
      { bc: '111', name: 'Plazma', qty: 2 },
      { bc: '222', name: 'Mlijeko', qty: 3 },
    ]
    expect(removeItem(items, '111')).toEqual([{ bc: '222', name: 'Mlijeko', qty: 3 }])
    expect(totalCount(items)).toBe(5)
    expect(addItem(items, milk)).toEqual([
      { bc: '111', name: 'Plazma', qty: 2 },
      { bc: '222', name: 'Mlijeko', qty: 4 },
    ])
  })
})
