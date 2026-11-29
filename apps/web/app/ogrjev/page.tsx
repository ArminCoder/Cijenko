import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import ListingLanding from '@/components/listings/ListingLanding'

export const revalidate = 300

export const metadata: Metadata = {
  title: `${t.ogrjev}: ${t.appName}`,
  description: t.ogrjevTagline,
}

export default function OgrjevPage() {
  return <ListingLanding kind="ogrjev" />
}
