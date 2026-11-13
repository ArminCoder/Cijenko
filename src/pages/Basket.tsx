import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ProductDetail } from '../../shared/catalog.ts'
import { t } from '../i18n.ts'
import { planBasket } from '../lib/basket.ts'
import { loadProducts } from '../lib/data.ts'
import { price } from '../lib/format.ts'
import { useApp } from '../state.tsx'

export default function Basket() {
  const { basket, setQty, clearBasket, chainName } = useApp()
  const [details, setDetails] = useState<Map<string, ProductDetail>>(new Map())
  const key = basket.map((x) => x.bc).join(',')

  useEffect(() => {
    loadProducts(key ? key.split(',') : []).then(setDetails)
  }, [key])

  const plan = useMemo(
    () => planBasket(basket.map((x) => ({ bc: x.bc, name: x.name, qty: x.qty, prices: details.get(x.bc)?.prices ?? [] }))),
    [basket, details],
  )
  const nameOf = (bc: string) => basket.find((x) => x.bc === bc)?.name ?? bc

  if (!basket.length) return <p className="notice">{t.basketEmpty}</p>

  return (
    <>
      <h1>{t.basket}</h1>
      <ul className="basket">
        {basket.map((x) => (
          <li key={x.bc}>
            <Link to={`/p/${x.bc}`}>{x.name}</Link>
            <div className="qty">
              <button onClick={() => setQty(x.bc, x.qty - 1)} aria-label="−">
                −
              </button>
              <span>{x.qty}</span>
              <button onClick={() => setQty(x.bc, x.qty + 1)} aria-label="+">
                +
              </button>
            </div>
          </li>
        ))}
      </ul>

      <section className="card">
        <h2>{t.oneStore}</h2>
        {!plan.bestSingle && <p className="muted">{t.noSingleStore}</p>}
        <table className="prices">
          <tbody>
            {plan.perChain.slice(0, 10).map((c, i) => (
              <tr key={c.chain} className={i === 0 && !c.missing.length ? 'cheapest' : ''}>
                <th scope="row">{chainName(c.chain)}</th>
                <td className="small muted">{c.missing.length > 0 && `${t.missing}: ${c.missing.map(nameOf).join(', ')}`}</td>
                <td className="num">
                  <strong>{price(c.total)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {plan.split.stops.length > 1 && (
        <section className="card">
          <h2>
            {t.splitShopping}: {price(plan.split.total)}
            {plan.bestSingle && plan.bestSingle.total > plan.split.total && (
              <span className="tag save">
                {t.save} {price(plan.bestSingle.total - plan.split.total)}
              </span>
            )}
          </h2>
          {plan.split.stops.map((s) => (
            <div key={s.chain} className="stop">
              <strong>
                {chainName(s.chain)} · {price(s.total)}
              </strong>
              <ul className="small">
                {s.items.map((i) => (
                  <li key={i.bc}>
                    {i.qty} × {nameOf(i.bc)} · {price(i.price)}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      <button className="link" onClick={clearBasket}>
        {t.clear}
      </button>
    </>
  )
}
