import { longDate, productSlug, shortDate, t } from '@cijenko/core'
import Link from 'next/link'
import SearchBox from '@/components/SearchBox'
import { api, getCountry, getFormat } from '@/lib/api'

export const revalidate = 600

export default async function Home() {
  const country = await getCountry()
  const [{ price, meta }, deals] = await Promise.all([getFormat(), api.deals(country)])
  const chain = (slug: string) => deals.chains[slug] ?? slug
  const topGap = deals.spread[0]?.pct

  return (
    <>
      <section className="hero">
        <h1>{t.heroTitle}</h1>
        <p className="lead">{t.heroLead}</p>
        <SearchBox big />
        <ul className="facts">
          <li>
            <strong>{meta.product_count.toLocaleString(meta.locale)}</strong> {t.products}
          </li>
          <li>
            <strong>{meta.chains.length}</strong> {t.stores}
          </li>
          {meta.updated_at && (
            <li>
              {t.updated} {longDate(meta.updated_at)}
            </li>
          )}
        </ul>
      </section>

      <section aria-labelledby="cats">
        <h2 id="cats">{t.categories}</h2>
        <div className="chips">
          {meta.categories.map((c) => (
            <Link key={c.code} href={`/kategorija/${c.code}`} className="chip">
              {c.name} <span className="muted">{c.count}</span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="more" className="stack">
        <h2 id="more">{t.moreCategories}</h2>
        <div className="chips">
          <Link href="/ogrjev" className="chip">
            {t.ogrjev}
          </Link>
          <Link href="/zdravlje" className="chip">
            {t.zdravlje}
          </Link>
        </div>
      </section>

      <div className="two-col">
        {deals.spread.length > 0 && (
          <section aria-labelledby="gaps">
            <h2 id="gaps">{t.biggestGaps}</h2>
            <p className="muted">
              {t.biggestGapsHint} {topGap}%.
            </p>
            <ul className="list card-list">
              {deals.spread.slice(0, 8).map((d) => (
                <li key={d.barcode}>
                  <Link href={`/proizvod/${productSlug(d.barcode, d.name)}`} className="row">
                    <span className="row-main">
                      <span className="row-title">{d.name}</span>
                      <span className="row-sub">
                        <b className="green">{price(Number(d.min))}</b> u {chain(d.cheapest)} · {t.elsewhereUpTo} {price(Number(d.max))}
                      </span>
                    </span>
                    <span className="pill pill-amber">−{d.pct}%</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {deals.sales.length > 0 && (
          <section aria-labelledby="sales">
            <h2 id="sales">{t.bestSales}</h2>
            <p className="muted">{t.bestSalesHint}</p>
            <ul className="list card-list">
              {deals.sales.slice(0, 8).map((d) => (
                <li key={`${d.barcode}-${d.chain}`}>
                  <Link href={`/proizvod/${productSlug(d.barcode, d.name)}`} className="row">
                    <span className="row-main">
                      <span className="row-title">{d.name}</span>
                      <span className="row-sub">
                        <b className="green">{price(Number(d.sale))}</b> u {chain(d.chain)} <s>{price(Number(d.regular))}</s>
                        {d.until && ` · ${t.saleUntil} ${shortDate(d.until)}`}
                      </span>
                    </span>
                    <span className="pill pill-amber">−{d.pct}%</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  )
}
