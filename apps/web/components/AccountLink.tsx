'use client'

import { t } from '@cijenko/core'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useUser } from '@/lib/account'

export default function AccountLink() {
  const user = useUser()
  const path = usePathname()
  const href = user ? '/profil' : '/prijava'
  return (
    <Link href={href} aria-current={path.startsWith(href) ? 'page' : undefined}>
      {user ? t.profile : t.signIn}
    </Link>
  )
}
