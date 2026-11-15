import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import LoginForm from '@/components/LoginForm'

export const metadata: Metadata = { title: t.signIn, robots: { index: false } }

type Props = { searchParams: Promise<{ dalje?: string }> }

export default async function LoginPage({ searchParams }: Props) {
  const { dalje } = await searchParams
  // only same-site paths, never an outside address
  const next = dalje && dalje.startsWith('/') && !dalje.startsWith('//') ? dalje : '/profil'
  return (
    <div className="narrow stack">
      <h1 className="page-title">{t.signIn}</h1>
      <p className="lead">{t.signInLead}</p>
      <LoginForm next={next} />
    </div>
  )
}
