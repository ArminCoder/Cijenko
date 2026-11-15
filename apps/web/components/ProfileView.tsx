'use client'

import { AccountError, moneyFormatter, productSlug, t, type ApiAlert, type ApiLimitReached, type ApiListSummary } from '@cijenko/core'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { account, setUser, signOut, useUser } from '@/lib/account'
import Icon from './Icon'
import LimitNotice from './LimitNotice'

type Props = { country: string; locale: string; currency: string; chains: { slug: string; name: string }[] }

export default function ProfileView({ country, locale, currency, chains }: Props) {
  const user = useUser()
  const router = useRouter()
  const price = useMemo(() => moneyFormatter(locale, currency), [locale, currency])
  const [lists, setLists] = useState<ApiListSummary[] | null>(null)
  const [alerts, setAlerts] = useState<ApiAlert[] | null>(null)
  const [limit, setLimit] = useState<ApiLimitReached | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (user === null) router.replace('/prijava?dalje=/profil')
    if (!user) return
    account
      .lists()
      .then(setLists)
      .catch(() => setLists([]))
    account
      .alerts()
      .then(setAlerts)
      .catch(() => setAlerts([]))
  }, [user, router])

  if (!user) return <p className="muted">{t.loading}</p>

  const favs = new Set(user.favourite_chains.filter((c) => c.country === country).map((c) => c.slug))

  async function toggleChain(slug: string) {
    const next = new Set(favs)
    if (next.has(slug)) next.delete(slug)
    else next.add(slug)
    setLimit(null)
    try {
      setUser(await account.setFavourites(country, [...next]))
    } catch (e) {
      if (e instanceof AccountError && e.limitReached) setLimit(e.limitReached)
    }
  }

  return (
    <div className="stack profile">
      <section className="card account-card">
        <div>
          <span className="row-sub">{t.signedInAs}</span>
          <strong>{user.email}</strong>
        </div>
        {user.plan === 'premium' ? (
          <span className="pill pill-amber">Premium</span>
        ) : (
          <Link href="/premium" className="pill pill-soft">
            {t.freePlan} · {t.seePremium}
          </Link>
        )}
      </section>

      <section aria-labelledby="fav">
        <h2 id="fav">{t.myStores}</h2>
        <p className="muted small">{t.myStoresHint}</p>
        <div className="chips">
          {chains.map((c) => (
            <button
              key={c.slug}
              type="button"
              className={favs.has(c.slug) ? 'chip chip-on' : 'chip'}
              aria-pressed={favs.has(c.slug)}
              onClick={() => toggleChain(c.slug)}
            >
              {favs.has(c.slug) && <Icon name="check" size={16} strokeWidth={2.4} />}
              {c.name}
            </button>
          ))}
        </div>
        {limit && <LimitNotice limit={limit} />}
      </section>

      <section aria-labelledby="lists">
        <h2 id="lists">{t.myLists}</h2>
        {lists === null ? (
          <p className="muted">{t.loading}</p>
        ) : lists.length === 0 ? (
          <p className="notice">{t.noLists}</p>
        ) : (
          <ul className="list card-list">
            {lists.map((l) => (
              <li key={l.id}>
                <Link href={`/liste/${l.id}`} className="row">
                  <span className="row-main">
                    <span className="row-title">{l.name}</span>
                    <span className="row-sub">
                      {l.item_count} {t.items}
                    </span>
                  </span>
                  <Icon name="forward" size={18} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="alerts">
        <h2 id="alerts">{t.myAlerts}</h2>
        {alerts === null ? (
          <p className="muted">{t.loading}</p>
        ) : alerts.length === 0 ? (
          <p className="notice">{t.noAlerts}</p>
        ) : (
          <ul className="list card-list">
            {alerts.map((a) => (
              <li key={a.id} className="row">
                <span className="row-main">
                  <Link href={`/proizvod/${productSlug(a.barcode, a.name)}`} className="row-title">
                    {a.name}
                  </Link>
                  <span className="row-sub">
                    {t.nowFrom} {a.current_price != null ? price(a.current_price) : '–'} · {t.whenSet} {price(a.baseline_price)}
                    {a.target_price != null && ` · ${t.target} ${price(a.target_price)}`}
                  </span>
                </span>
                <button
                  type="button"
                  className="btn-qty"
                  aria-label={`${t.removeAlert}: ${a.name}`}
                  onClick={async () => {
                    await account.deleteAlert(a.id)
                    setAlerts((all) => all?.filter((x) => x.id !== a.id) ?? null)
                  }}
                >
                  <Icon name="trash" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="stack account-actions">
        <button
          type="button"
          className="btn btn-outline"
          onClick={async () => {
            await signOut()
            router.push('/')
          }}
        >
          {t.signOut}
        </button>
        {confirmDelete ? (
          <div className="notice notice-error stack">
            <p>{t.deleteAccountConfirm}</p>
            <div className="actions">
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  await account.deleteAccount()
                  setUser(null)
                  router.push('/')
                }}
              >
                {t.deleteAccountYes}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setConfirmDelete(false)}>
                {t.cancel}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn-link" onClick={() => setConfirmDelete(true)}>
            {t.deleteAccount}
          </button>
        )}
      </section>
    </div>
  )
}
