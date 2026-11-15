'use client'

import { AccountError, createApi, moneyFormatter, productSlug, t, type ApiBasketPlan, type ApiLimitReached } from '@cijenko/core'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { account, useUser } from '@/lib/account'
import { useBasket } from '@/lib/basket'
import Icon from './Icon'
import LimitNotice from './LimitNotice'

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
  const user = useUser()
  const mine = useMemo(() => user?.favourite_chains.filter((c) => c.country === country).map((c) => c.slug) ?? [], [user, country])
  const [onlyMine, setOnlyMine] = useState(false)
  const [saved, setSaved] = useState<{ id: number } | null>(null)
  const [limit, setLimit] = useState<ApiLimitReached | null>(null)
  const chainFilter = onlyMine && mine.length ? mine : undefined
  const price = useMemo(() => moneyFormatter(locale, currency), [locale, currency])
  const [plan, setPlan] = useState<{ key: string; plan: ApiBasketPlan | null; error?: boolean } | null>(null)
  const key = items.map((i) => `${i.bc}x${i.qty}`).join(',') + (chainFilter ? `|${chainFilter.join(',')}` : '')

  useEffect(() => {
    if (!key) return
    let alive = true
    api
      .basketPlan(
        country,
        key
          .split('|')[0]
          .split(',')
          .map((p) => {
            const [barcode, qty] = p.split('x')
            return { barcode, qty: Number(qty) }
          }),
        key.includes('|') ? key.split('|')[1].split(',') : undefined,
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

  async function saveList() {
    setLimit(null)
    try {
      const list = await account.createList(
        t.defaultListName,
        items.map((i) => ({ barcode: i.bc, qty: i.qty })),
        country,
      )
      setSaved({ id: list.id })
    } catch (e) {
      if (e instanceof AccountError && e.limitReached) setLimit(e.limitReached)
    }
  }

  return (
    <div className="stack">
      {current?.error && <p className="notice notice-error">{t.loadError}</p>}

      {mine.length > 0 && (
        <label className="switch">
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
          {t.onlyMyStores} (
          {user!.favourite_chains
            .filter((c) => c.country === country)
            .map((c) => c.name)
            .join(', ')}
          )
        </label>
      )}
      {current?.plan?.unavailable.length ? <p className="notice">{t.notInMyStores.replace('{n}', String(current.plan.unavailable.length))}</p> : null}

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

      {user ? (
        saved ? (
          <p className="notice" role="status">
            {t.listSaved} <Link href={`/liste/${saved.id}`}>{t.openList}</Link>
          </p>
        ) : (
          <button type="button" className="btn btn-outline" onClick={saveList}>
            {t.saveAsList}
          </button>
        )
      ) : user === null ? (
        <p className="muted small">
          <Link href="/prijava?dalje=/korpa">{t.signIn}</Link> {t.signInToSave}
        </p>
      ) : null}
      {limit && <LimitNotice limit={limit} />}

      <button type="button" className="btn-link" onClick={clear}>
        {t.clear}
      </button>
    </div>
  )
}
