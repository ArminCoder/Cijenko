import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { t } from '@cijenko/core'

export default function SearchBox({ initial = '', autoFocus = false, onSearch }: { initial?: string; autoFocus?: boolean; onSearch?: (q: string) => void }) {
  const [q, setQ] = useState(initial)
  const navigate = useNavigate()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const query = q.trim()
    if (/^\d{8,14}$/.test(query)) return navigate(`/p/${query}`)
    if (onSearch) onSearch(query)
    else navigate(`/trazi?q=${encodeURIComponent(query)}`)
  }

  return (
    <form className="search" onSubmit={submit} role="search">
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          onSearch?.(e.target.value)
        }}
        placeholder={t.searchPlaceholder}
        aria-label={t.searchPlaceholder}
        autoFocus={autoFocus}
        enterKeyHint="search"
      />
      <button type="submit">{t.search}</button>
    </form>
  )
}
