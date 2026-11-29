import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import ListingItemView from '@/components/listings/ListingItemView'
import { getListingsCountry } from '@/lib/api'
import { loadItem } from '@/lib/listings'

export const revalidate = 300

type Props = { params: Promise<{ item: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await loadItem(await getListingsCountry(), 'zdravlje', (await params).item)
  return item ? { title: `${item.name}: ${t.zdravlje}`, description: `${item.name}, ${t.zdravljeTagline.toLowerCase()}` } : { title: t.notFound }
}

export default async function ZdravljeItemPage({ params }: Props) {
  return <ListingItemView kind="zdravlje" code={(await params).item} />
}
