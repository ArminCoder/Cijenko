'use client'

import { t } from '@cijenko/core'
import { useBasket } from '@/lib/basket'
import Icon from './Icon'

export default function AddToBasket({ barcode, name }: { barcode: string; name: string }) {
  const { items, add } = useBasket()
  const inBasket = items.find((x) => x.bc === barcode)
  return (
    <button type="button" className="btn btn-dark btn-wide" onClick={() => add({ bc: barcode, name })}>
      <Icon name="basket" size={20} />
      {inBasket ? `${t.inBasket} (${inBasket.qty}) · +1` : t.addToBasket}
    </button>
  )
}
