'use client'

import { moneyFormatter, productSlug, t, type ApiList } from '@cijenko/core'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { account, useUser } from '@/lib/account'
import { useBasket } from '@/lib/basket'
import Icon from './Icon'

export default function ListView({ id, locale, currency }: { id: number; locale: string; currency: string }) {
  const user = useUser()
  const router = useRouter()
  const basket = useBasket()
  const price = useMemo(() => moneyFormatter(locale, currency), [locale, currency])
  const [list, setList] = useState<ApiList | null | undefined>(undefined)

  useEffect(() => {
    if (user === null) router.replace(`/prijava?dalje=/liste/${id}`)
    if (!user) return
    account
      .list(id)
      .then(setList)
      .catch(() => setList(null))
  }, [user, id, router])

  if (list === undefined) return <p className="muted">{t.loading}</p>
  if (list === null) return <p className="notice">{t.listNotFound}</p>

  return (
    <div className="stack">
      <h1 className="page-title">{list.name}</h1>
      {list.items.length === 0 ? (
        <p className="notice">{t.listEmpty}</p>
      ) : (
        <ul className="list card-list">
          {list.items.map((i) => (
            <li key={i.barcode} className="row">
              <span className="row-main">
                <Link href={`/proizvod/${productSlug(i.barcode, i.name)}`} className="row-title">
                  {i.name}
                </Link>
                {i.min_price != null && (
                  <span className="row-sub">
                    {t.from} {price(i.min_price)}
                  </span>
                )}
              </span>
              <span className="qty">
                <button
                  type="button"
                  className="btn-qty"
                  aria-label={`${t.less}: ${i.name}`}
                  onClick={async () =>
                    setList(i.qty > 1 ? await account.setListQty(list.id, i.barcode, i.qty - 1) : await account.removeFromList(list.id, i.barcode))
                  }
                >
                  <Icon name="minus" size={18} />
                </button>
                <span className="num">{i.qty}</span>
                <button
                  type="button"
                  className="btn-qty"
                  aria-label={`${t.more}: ${i.name}`}
                  onClick={async () => setList(await account.setListQty(list.id, i.barcode, i.qty + 1))}
                >
                  <Icon name="plus" size={18} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        <button
          type="button"
          className="btn btn-primary btn-wide"
          disabled={!list.items.length}
          onClick={() => {
            basket.replace(list.items.map((i) => ({ bc: i.barcode, name: i.name, qty: i.qty })))
            router.push('/korpa')
          }}
        >
          <Icon name="basket" size={20} /> {t.listToBasket}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          onClick={async () => {
            await account.deleteList(list.id)
            router.push('/profil')
          }}
        >
          {t.deleteList}
        </button>
      </div>
    </div>
  )
}
