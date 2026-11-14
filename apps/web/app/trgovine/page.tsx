import { longDate, t } from '@cijenko/core'
import type { Metadata } from 'next'
import { getMeta } from '@/lib/api'

export const metadata: Metadata = { title: t.chainList }
export const revalidate = 3600

export default async function ChainsPage() {
  const meta = await getMeta()
  return (
    <>
      <h1 className="page-title">{t.chainList}</h1>
      <p className="lead">{t.chainsLead}</p>
      <ul className="list card-list">
        {meta.chains.map((c) => (
          <li key={c.slug} className="row">
            <span className="row-main">
              <span className="row-title">{c.name}</span>
              {c.price_date && (
                <span className="row-sub">
                  {t.priceListDate} {longDate(c.price_date)}
                </span>
              )}
            </span>
            <span className="row-price num">
              <strong>{c.products.toLocaleString(meta.locale)}</strong>
              <span className="row-sub">{t.products}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="muted small">
        {t.source}: <a href={meta.source.url}>{meta.source.name}</a> · {meta.source.licence}
      </p>
    </>
  )
}
