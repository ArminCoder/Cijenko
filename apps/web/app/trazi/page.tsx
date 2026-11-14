import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import SearchBox from '@/components/SearchBox'
import SearchResults from '@/components/SearchResults'

type Props = { searchParams: Promise<{ q?: string; kat?: string; akcija?: string; strana?: string }> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await searchParams
  // search pages stay out of Google; product and category pages are what gets indexed
  return { title: q ? `${t.search}: ${q}` : t.search, robots: { index: false } }
}

export default async function SearchPage({ searchParams }: Props) {
  const { q = '', kat, akcija, strana } = await searchParams
  return (
    <>
      <h1 className="page-title">{q ? `„${q}“` : t.search}</h1>
      <SearchBox q={q} autoFocus={!q && !kat} />
      <SearchResults base="/trazi" q={q} cat={kat} sale={akcija === '1'} page={Math.max(1, Number(strana) || 1)} />
    </>
  )
}
