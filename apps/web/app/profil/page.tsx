import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import ProfileView from '@/components/ProfileView'
import { getMeta } from '@/lib/api'

export const metadata: Metadata = { title: t.profile, robots: { index: false } }

export default async function ProfilePage() {
  const meta = await getMeta()
  return (
    <>
      <h1 className="page-title">{t.profile}</h1>
      <ProfileView country={meta.country} locale={meta.locale} currency={meta.currency} chains={meta.chains.map(({ slug, name }) => ({ slug, name }))} />
    </>
  )
}
