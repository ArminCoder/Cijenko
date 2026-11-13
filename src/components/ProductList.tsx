import { Link } from 'react-router-dom'
import type { IndexRow } from '../../shared/catalog.ts'
import { t } from '../i18n.ts'
import { price } from '../lib/format.ts'

export default function ProductList({ rows }: { rows: IndexRow[] }) {
  return (
    <ul className="plist">
      {rows.map(([bc, name, brand, , min, max, chains, onSale]) => (
        <li key={bc}>
          <Link to={`/p/${bc}`}>
            <div className="plist-main">
              <span className="plist-name">{name}</span>
              <span className="muted small">
                {brand && `${brand} · `}
                {chains} {t.stores}
                {onSale ? <span className="tag sale">{t.sale}</span> : null}
              </span>
            </div>
            <div className="plist-price">
              <span className="small muted">{min === max ? '' : t.from}</span> <strong>{price(min)}</strong>
              {max > min && <span className="small muted strike-none">do {price(max)}</span>}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
