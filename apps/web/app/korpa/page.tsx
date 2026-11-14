import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import BasketView from '@/components/BasketView'
import { getMeta } from '@/lib/api'

export const metadata: Metadata = { title: t.basket, robots: { index: false } }

export default async function BasketPage() {
  const meta = await getMeta()
  return (
    <>
      <h1 className="page-title">{t.basket}</h1>
      <BasketView country={meta.country} locale={meta.locale} currency={meta.currency} chains={Object.fromEntries(meta.chains.map((c) => [c.slug, c.name]))} />
    </>
  )
}
