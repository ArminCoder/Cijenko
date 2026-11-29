import { t, type ListingKind } from '@cijenko/core'
import Link from 'next/link'
import { api, getListingsFormat } from '@/lib/api'

const title = (kind: ListingKind) => (kind === 'ogrjev' ? t.ogrjev : t.zdravlje)
const tagline = (kind: ListingKind) => (kind === 'ogrjev' ? t.ogrjevTagline : t.zdravljeTagline)

/** Landing page for a hand-curated category: its groups and the items you can compare. */
export default async function ListingLanding({ kind }: { kind: ListingKind }) {
  const { country, price } = await getListingsFormat()
  const data = await api.listingCatalog(country, kind, { next: { revalidate: 300 } })

  return (
    <>
      <p className="crumbs">
        <Link href="/">{t.home}</Link> / {title(kind)}
      </p>
      <h1 className="page-title">{title(kind)}</h1>
      <p className="muted">{tagline(kind)}</p>

      {kind === 'zdravlje' && <p className="note">{t.zdravljeDisclaimer}</p>}

      <div className="stack">
        {data.categories.map((cat) => (
          <section key={cat.code} className="card card-flush" aria-labelledby={`cat-${cat.code}`}>
            <div className="card-head">
              <h2 id={`cat-${cat.code}`}>{cat.name}</h2>
            </div>
            <ul className="list">
              {cat.items.map((it) => (
                <li key={it.code}>
                  <Link className="row" href={`/${kind}/${it.code}`}>
                    <span className="row-main">
                      <span className="row-title">{it.name}</span>
                      <span className="row-sub">
                        {it.offer_count} {t.offersCount}
                      </span>
                    </span>
                    <span className="row-price">
                      {it.min_compare_price != null ? (
                        <>
                          <span className="row-sub">{t.from}</span>
                          <strong>{price(it.min_compare_price)}</strong>
                          <span className="row-sub">{it.compare_label}</span>
                        </>
                      ) : (
                        <span className="row-sub">{t.noOffers}</span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
