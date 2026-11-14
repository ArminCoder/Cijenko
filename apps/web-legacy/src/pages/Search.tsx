import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ProductList from '../components/ProductList.tsx'
import SearchBox from '../components/SearchBox.tsx'
import { t } from '@cijenko/core'
import { search } from '../lib/data.ts'
import { useApp } from '../state.tsx'

const PAGE = 40

export default function Search() {
  const { index, meta } = useApp()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const cat = params.get('kat') ?? ''
  const onSale = params.get('akcija') === '1'
  const [limit, setLimit] = useState(PAGE)

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
    setLimit(PAGE)
  }

  const results = useMemo(() => (index ? search(index, q, { category: cat || undefined, onSale, limit: limit + 1 }) : null), [index, q, cat, onSale, limit])

  return (
    <>
      <SearchBox initial={q} autoFocus={!cat} onSearch={(v) => update({ q: v })} />
      <div className="filters">
        <select value={cat} onChange={(e) => update({ kat: e.target.value })} aria-label={t.categories}>
          <option value="">{t.allCategories}</option>
          {meta?.categories.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.count})
            </option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={onSale} onChange={(e) => update({ akcija: e.target.checked ? '1' : '' })} />
          {t.onlyOnSale}
        </label>
      </div>
      {!results ? (
        <p className="muted">{t.loading}</p>
      ) : results.length === 0 ? (
        <p className="muted">{t.noResults}</p>
      ) : (
        <>
          <ProductList rows={results.slice(0, limit)} />
          {results.length > limit && (
            <button className="more" onClick={() => setLimit((l) => l + PAGE)}>
              {t.showMore}
            </button>
          )}
        </>
      )}
    </>
  )
}
