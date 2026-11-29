'use client'

import { t, type ListingKind } from '@cijenko/core'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { account, useUser } from '@/lib/account'

/** Report a price you have seen. Saved as pending for admin review. Needs sign-in. */
export default function ReportPriceForm({ kind, country, item, itemName }: { kind: ListingKind; country: string; item: string; itemName: string }) {
  const user = useUser()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [providerName, setProviderName] = useState('')
  const [city, setCity] = useState('')
  const [price, setPrice] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (done) return <p className="note">{t.reportThanks}</p>

  if (!open) {
    return (
      <button type="button" className="btn btn-outline" onClick={() => setOpen(true)}>
        {t.reportPrice}
      </button>
    )
  }

  if (user === null) {
    return (
      <section className="card stack">
        <p>{t.reportSignIn}</p>
        <Link className="btn btn-dark" href={`/prijava?next=${encodeURIComponent(pathname)}`}>
          {t.signIn}
        </Link>
      </section>
    )
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await account.reportPrice({
        country,
        kind,
        item,
        provider_name: providerName.trim(),
        city: city.trim() || undefined,
        price: Number(price.replace(',', '.')),
        source_url: sourceUrl.trim() || undefined,
      })
      setDone(true)
    } catch {
      setError(t.loadError)
      setBusy(false)
    }
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <div className="card-head">
        <h2>
          {t.reportPrice}: {itemName}
        </h2>
      </div>
      <p className="muted small">{t.reportPriceHint}</p>
      <label className="field">
        <span>{t.reportNewSeller}</span>
        <input required value={providerName} onChange={(e) => setProviderName(e.target.value)} />
      </label>
      <label className="field">
        <span>{t.reportCity}</span>
        <input value={city} onChange={(e) => setCity(e.target.value)} />
      </label>
      <label className="field">
        <span>{t.reportPriceField}</span>
        <input required inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
      </label>
      <label className="field">
        <span>{t.reportSourceUrl}</span>
        <input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
      </label>
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-dark" disabled={busy}>
        {t.reportSend}
      </button>
    </form>
  )
}
