import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { ProductDetail } from '../../shared/catalog.ts'
import PriceHistory from '../components/PriceHistory.tsx'
import { t } from '../i18n.ts'
import { loadProduct } from '../lib/data.ts'
import { pct, price, shortDate } from '../lib/format.ts'
import { useApp } from '../state.tsx'

export default function Product() {
  const { bc = '' } = useParams()
  const { chainName, meta, basket, addToBasket } = useApp()
  const [loaded, setLoaded] = useState<{ bc: string; product: ProductDetail | null } | null>(null)

  useEffect(() => {
    let alive = true
    loadProduct(bc)
      .catch(() => null)
      .then((product) => alive && setLoaded({ bc, product }))
    return () => {
      alive = false
    }
  }, [bc])

  // undefined while the product for this barcode is still loading
  const product = loaded?.bc === bc ? loaded.product : undefined

  if (product === undefined) return <p className="muted">{t.loading}</p>
  if (product === null)
    return (
      <p className="notice">
        {t.notFound} <Link to="/">{t.home}</Link>
      </p>
    )

  const cheapest = product.prices[0]
  const dearest = product.prices[product.prices.length - 1]
  const category = meta?.categories.find((c) => c.code === product.cat)
  const inBasket = basket.find((x) => x.bc === product.bc)

  return (
    <>
      <p className="crumbs small">
        <Link to="/">{t.home}</Link>
        {category && (
          <>
            {' / '}
            <Link to={`/trazi?kat=${category.code}`}>{category.name}</Link>
          </>
        )}
      </p>
      <h1 className="pname">{product.name}</h1>
      <p className="muted small">
        {product.brand && `${product.brand} · `}
        {t.barcode} {product.bc}
      </p>

      <section className="best card">
        <div>
          <span className="muted small">{t.cheapestAt}</span>
          <div className="best-chain">{chainName(cheapest.c)}</div>
        </div>
        <div className="best-price">
          {price(cheapest.e)}
          {dearest.e > cheapest.e && (
            <span className="small">
              {t.save} do {price(dearest.e - cheapest.e)} (−{pct(dearest.e, cheapest.e)}%)
            </span>
          )}
        </div>
        <button className="primary" onClick={() => addToBasket({ bc: product.bc, name: product.name })}>
          {inBasket ? `${t.inBasket} (${inBasket.qty}) +` : t.addToBasket}
        </button>
      </section>

      <section className="card">
        <table className="prices">
          <tbody>
            {product.prices.map((p, i) => (
              <tr key={p.c} className={i === 0 ? 'cheapest' : ''}>
                <th scope="row">
                  {chainName(p.c)}
                  {p.s != null && (
                    <div>
                      <span className="tag sale">
                        {t.sale}
                        {p.st && ` do ${shortDate(p.st)}`}
                      </span>
                    </div>
                  )}
                </th>
                <td className="num">
                  <strong>{price(p.e)}</strong>
                  {p.s != null && <div className="small muted strike">{price(p.r)}</div>}
                  {p.rmax && <div className="small muted">do {price(p.rmax)}</div>}
                </td>
                <td className="num small muted diff">{i === 0 ? '' : `+${price(p.e - cheapest.e)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <PriceHistory product={product} chainName={chainName} />
    </>
  )
}
