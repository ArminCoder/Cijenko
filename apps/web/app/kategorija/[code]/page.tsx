import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import SearchResults from '@/components/SearchResults'
import { getMeta } from '@/lib/api'

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ akcija?: string; strana?: string }> }

async function category(code: string) {
  return (await getMeta()).categories.find((c) => c.code === code)
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await category((await params).code)
  return c ? { title: `${c.name}: ${t.categoryTitle}`, description: `${t.categoryDescription} ${c.name.toLowerCase()}.` } : {}
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { code } = await params
  const { akcija, strana } = await searchParams
  const c = await category(code)
  if (!c) notFound()
  return (
    <>
      <p className="crumbs">
        <Link href="/">{t.home}</Link> / {t.categories}
      </p>
      <h1 className="page-title">{c.name}</h1>
      <SearchResults base={`/kategorija/${code}`} cat={code} sale={akcija === '1'} page={Math.max(1, Number(strana) || 1)} />
    </>
  )
}
