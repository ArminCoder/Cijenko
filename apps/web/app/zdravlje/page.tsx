import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import ListingLanding from '@/components/listings/ListingLanding'

export const revalidate = 300

export const metadata: Metadata = {
  title: `${t.zdravlje}: ${t.appName}`,
  description: t.zdravljeTagline,
}

export default function ZdravljePage() {
  return <ListingLanding kind="zdravlje" />
}
