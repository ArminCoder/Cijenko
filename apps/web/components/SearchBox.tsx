import { t } from '@cijenko/core'
import Link from 'next/link'
import Icon from './Icon'

/** A plain GET form: works before JavaScript loads and on any phone. */
export default function SearchBox({ q = '', autoFocus = false, big = false }: { q?: string; autoFocus?: boolean; big?: boolean }) {
  return (
    <form action="/trazi" method="get" role="search" className={big ? 'search search-big' : 'search'}>
      <label className="search-field">
        <Icon name="search" size={20} />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          autoFocus={autoFocus}
          enterKeyHint="search"
        />
      </label>
      <button type="submit" className="btn btn-primary">
        {t.search}
      </button>
      <Link href="/skener" className="btn btn-icon" aria-label={t.scanTitle}>
        <Icon name="scan" size={24} />
      </Link>
    </form>
  )
}
