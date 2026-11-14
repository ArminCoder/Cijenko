import { t } from '@cijenko/core'
import Link from 'next/link'
import { api, getCountry, getFormat } from '@/lib/api'
import ProductList from './ProductList'

/** Results with filters and paging. Filters are plain links and a GET form, so they work without JavaScript. */
export default async function SearchResults({ base, q, cat, sale, page }: { base: string; q?: string; cat?: string; sale?: boolean; page: number }) {
  const [country, { price, meta }] = await Promise.all([getCountry(), getFormat()])
  const res = await api.search(country, { q, cat, sale, page })
  const pages = Math.max(1, Math.ceil(res.count / 40))
  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    const merged = { q, kat: base === '/trazi' ? cat : undefined, akcija: sale ? '1' : undefined, ...patch }
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v)
    const s = p.toString()
    return s ? `${base}?${s}` : base
  }

  return (
    <>
      <div className="filters">
        <Link href={link({ akcija: sale ? undefined : '1', strana: undefined })} className={sale ? 'chip chip-on' : 'chip'} aria-pressed={sale}>
          {t.onlyOnSale}
        </Link>
        {base === '/trazi' &&
          meta.categories.slice(0, 8).map((c) => (
            <Link
              key={c.code}
              href={link({ kat: cat === c.code ? undefined : c.code, strana: undefined })}
              className={cat === c.code ? 'chip chip-on' : 'chip'}
            >
              {c.name}
            </Link>
          ))}
      </div>
      <p className="muted small" aria-live="polite">
        {res.count.toLocaleString(meta.locale)} {t.results}
      </p>
      {res.results.length === 0 ? <p className="notice">{t.noResults}</p> : <ProductList rows={res.results} price={price} />}
      {pages > 1 && (
        <nav className="pager" aria-label={t.pages}>
          {page > 1 && <Link href={link({ strana: page > 2 ? String(page - 1) : undefined })}>← {t.previous}</Link>}
          <span className="muted">
            {page} / {pages}
          </span>
          {page < pages && <Link href={link({ strana: String(page + 1) })}>{t.next} →</Link>}
        </nav>
      )}
    </>
  )
}
