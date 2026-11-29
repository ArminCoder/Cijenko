import { shortDate, t, type ListingKind } from '@cijenko/core'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getListingsFormat } from '@/lib/api'
import { loadItem } from '@/lib/listings'
import ReportPriceForm from './ReportPriceForm'

const title = (kind: ListingKind) => (kind === 'ogrjev' ? t.ogrjev : t.zdravlje)

export default async function ListingItemView({ kind, code }: { kind: ListingKind; code: string }) {
  const { country, price } = await getListingsFormat()
  const item = await loadItem(country, kind, code)
  if (!item) notFound()

  const best = item.offers.find((o) => !o.stale) ?? item.offers[0]

  return (
    <article className="stack">
      <p className="crumbs">
        <Link href="/">{t.home}</Link> / <Link href={`/${kind}`}>{title(kind)}</Link> / {item.category.name}
      </p>
      <h1 className="page-title">{item.name}</h1>
      <p className="muted small">
        {item.unit} · {t.cheapest} {item.compare_label}
      </p>

      {kind === 'zdravlje' && <p className="note">{t.zdravljeDisclaimer}</p>}

      {item.offers.length === 0 ? (
        <p className="muted">{t.noOffers}</p>
      ) : (
        <section className="card card-flush" aria-label={item.name}>
          <ul className="list">
            {item.offers.map((o, i) => (
              <li key={`${o.provider.slug}-${i}`} className={o.stale ? 'row price-row row-stale' : 'row price-row'}>
                <span className="row-main">
                  <span className={o === best ? 'row-title green' : 'row-title'}>{o.provider.name}</span>
                  <span className="row-sub">
                    {[o.provider.city, kind === 'ogrjev' ? (o.provider.delivery ? t.delivery : t.noDelivery) : null].filter(Boolean).join(' · ')}
                  </span>
                  <span className="row-sub">
                    {t.seenOn} {shortDate(o.date_seen)}
                    {o.stale && ` · ${t.staleNote}`}
                    {o.source_url && (
                      <>
                        {' · '}
                        <a href={o.source_url} target="_blank" rel="nofollow noopener noreferrer">
                          {kind === 'zdravlje' ? t.priceList : t.source}
                        </a>
                      </>
                    )}
                  </span>
                  {o.provider.phone && (
                    <span className="row-sub">
                      {t.phone}: {o.provider.phone}
                    </span>
                  )}
                </span>
                <span className="row-price">
                  <strong className={o === best ? 'green' : undefined}>{price(o.compare_price)}</strong>
                  <span className="row-sub">{item.compare_label}</span>
                  {item.compare_basis !== 'each' && (
                    <span className="row-sub">
                      {price(o.price)} / {item.unit}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ReportPriceForm kind={kind} country={country} item={item.code} itemName={item.name} />
    </article>
  )
}
