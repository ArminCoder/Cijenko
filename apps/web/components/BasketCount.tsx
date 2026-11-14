'use client'

import { useBasket } from '@/lib/basket'

export default function BasketCount() {
  const { count } = useBasket()
  return count > 0 ? <span className="badge">{count}</span> : null
}
