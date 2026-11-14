'use client'

import { createApi, moneyFormatter, productSlug, t, type ApiBasketPlan } from '@cijenko/core'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useBasket } from '@/lib/basket'
import Icon from './Icon'

const api = createApi({ baseUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1' })

export default function BasketView({
  country,
  locale,
  currency,
  chains,
}: {
  country: string
  locale: string
  currency: string
  chains: Record<string, string>
}) {
  const { items, setQty, clear } = useBasket()
  const price = useMemo(() => moneyFormatter(locale, currency), [locale, currency])
  const [plan, setPlan] = useState<{ key: string; plan: ApiBasketPlan | null; error?: boolean } | null>(null)
  const key = items.map((i) => `${i.bc}x${i.qty}`).join(',')

  useEffect(() => {
    if (!key) return
    let alive = true
    api
      .basketPlan(
        country,
        key.split(',').map((p) => {
          const [barcode, qty] = p.split('x')
          return { barcode, qty: Number(qty) }
        }),
      )
      .then((p) => alive && setPlan({ key, plan: p }))
      .catch(() => alive && setPlan({ key, plan: null, error: true }))
    return () => {
      alive = false
    }
  }, [country, key])

  const nameOf = (bc: string) => items.find((x) => x.bc === bc)?.name ?? bc
  const chainName = (slug: string) => chains[slug] ?? slug
  const current = plan?.key === key ? plan : null

  if (!items.length) {
    return (
      <div className="empty card">
        <Icon name="basket" size={32} />
        <p>{t.basketEmpty}</p>
        <Link href="/trazi" className="btn btn-primary">
          {t.findProducts}
        </Link>
      </div>
    )
  }

  const best = current?.plan?.best_single
  const others = current?.plan?.per_chain.filter((c) => c.chain !== best?.chain && !c.missing.length).slice(0, 4) ?? []
  const split = current?.plan?.split

  return (
    <div className="stack">
      {current?.error && <p className="notice notice-error">{t.loadError}</p>}

      {best && (
        <section className="hero-card" aria-live="polite">
          <div className="hero-card-top">
            <div>
              <span className="hero-card-label">{t.oneStore}</span>
              <span className="hero-card-chain">{chainName(best.chain)}</span>
            </div>
            <span className="hero-card-price">{price(best.total)}</span>
          </div>
          {others.length > 0 && (
            <ul className="hero-card-others">
              {others.map((c) => (
                <li key={c.chain}>
                  <span>{chainName(c.chain)}</span>
                  <span>
                    {price(c.total)} · +{price(c.total - best.total)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {current && !best && current.plan && <p className="notice">{t.noSingleStore}</p>}

      {split && split.stops.length > 1 && (
        <section className="card">
          <div className="card-head">
            <h2>
              {t.splitShopping}: {price(split.total)}
            </h2>
            {best && best.total > split.total && (
              <span className="pill pill-amber">
                {t.save} {price(best.total - split.total)}
              </span>
            )}
          </div>
          <ul className="stops">
            {split.stops.map((s) => (
              <li key={s.chain}>
                <strong>{chainName(s.chain)}</strong>
                <span className="muted">{s.items.map((i) => nameOf(i.barcode)).join(', ')}</span>
                <span className="num">{price(s.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ul className="list card-list">
        {items.map((x) => (
          <li key={x.bc} className="row">
            <Link href={`/proizvod/${productSlug(x.bc, x.name)}`} className="row-main row-title">
              {x.name}
            </Link>
            <span className="qty">
              <button type="button" className="btn-qty" aria-label={`${t.less}: ${x.name}`} onClick={() => setQty(x.bc, x.qty - 1)}>
                <Icon name="minus" size={18} />
              </button>
              <span className="num" aria-label={t.quantity}>
                {x.qty}
              </span>
              <button type="button" className="btn-qty" aria-label={`${t.more}: ${x.name}`} onClick={() => setQty(x.bc, x.qty + 1)}>
                <Icon name="plus" size={18} />
              </button>
            </span>
          </li>
        ))}
      </ul>
      {current?.plan?.unknown.length ? <p className="muted small">{t.unknownInBasket}</p> : null}
      <button type="button" className="btn-link" onClick={clear}>
        {t.clear}
      </button>
    </div>
  )
}
