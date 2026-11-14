import { productSlug, t, type ApiSearchRow } from '@cijenko/core'
import Link from 'next/link'

export default function ProductList({ rows, price }: { rows: ApiSearchRow[]; price: (n: number) => string }) {
  return (
    <ul className="list card-list">
      {rows.map((r) => (
        <li key={r.barcode}>
          <Link href={`/proizvod/${productSlug(r.barcode, r.name)}`} className="row">
            <span className="row-main">
              <span className="row-title">{r.name}</span>
              <span className="row-sub">
                {r.brand && `${r.brand} · `}
                {r.chain_count} {t.stores}
                {r.on_sale && <span className="tag tag-sale">{t.sale}</span>}
              </span>
            </span>
            <span className="row-price">
              {r.max_price > r.min_price && <span className="row-sub">{t.from}</span>}
              <strong>{price(r.min_price)}</strong>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
