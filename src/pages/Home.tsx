import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Deals } from '../../shared/catalog.ts'
import SearchBox from '../components/SearchBox.tsx'
import { t } from '../i18n.ts'
import { loadDeals } from '../lib/data.ts'
import { longDate, price, shortDate } from '../lib/format.ts'
import { useApp } from '../state.tsx'

export default function Home() {
  const { meta, chainName } = useApp()
  const [deals, setDeals] = useState<Deals | null>(null)
  useEffect(() => {
    loadDeals()
      .then(setDeals)
      .catch(() => setDeals({ spread: [], sales: [] }))
  }, [])

  const maxGap = deals?.spread[0]?.pct

  return (
    <>
      <section className="hero">
        <h1>{t.tagline}</h1>
        <SearchBox />
        {meta && (
          <p className="stats">
            <strong>{meta.productCount.toLocaleString(meta.locale)}</strong> {t.products} · <strong>{meta.chains.length}</strong> {t.stores} · {t.updated}{' '}
            {longDate(meta.updatedAt)}
          </p>
        )}
      </section>

      {meta && (
        <section>
          <h2>{t.categories}</h2>
          <div className="chips">
            {meta.categories.map((c) => (
              <Link key={c.code} to={`/trazi?kat=${c.code}`} className="chip">
                {c.name} <span className="muted">{c.count}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {deals && deals.spread.length > 0 && (
        <section>
          <h2>{t.biggestGaps}</h2>
          <p className="muted">
            {t.biggestGapsHint} {maxGap}%.
          </p>
          <ul className="deals">
            {deals.spread.slice(0, 12).map((d) => (
              <li key={d.bc}>
                <Link to={`/p/${d.bc}`}>
                  <span className="deal-pct">−{d.pct}%</span>
                  <span className="deal-name">{d.name}</span>
                  <span className="small muted">
                    {price(d.min)} u {chainName(d.cheapest)} · do {price(d.max)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {deals && deals.sales.length > 0 && (
        <section>
          <h2>{t.bestSales}</h2>
          <ul className="deals">
            {deals.sales.slice(0, 12).map((d) => (
              <li key={`${d.bc}-${d.chain}`}>
                <Link to={`/p/${d.bc}`}>
                  <span className="deal-pct sale">−{d.pct}%</span>
                  <span className="deal-name">{d.name}</span>
                  <span className="small muted">
                    {price(d.sale)} u {chainName(d.chain)} (umjesto {price(d.regular)}){d.until && ` · ${t.saleUntil} ${shortDate(d.until)}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
