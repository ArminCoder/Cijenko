import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import ListView from '@/components/ListView'
import { getMeta } from '@/lib/api'

export const metadata: Metadata = { title: t.myLists, robots: { index: false } }

export default async function ListPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const meta = await getMeta()
  return <ListView id={id} locale={meta.locale} currency={meta.currency} />
}
