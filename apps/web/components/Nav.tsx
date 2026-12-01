'use client'

import { t } from '@cijenko/core'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import AccountLink from './AccountLink'
import Icon, { type IconName } from './Icon'

const items: { href: string; label: string; icon: IconName }[] = [
  { href: '/', label: t.home, icon: 'home' },
  { href: '/akcije', label: t.akcije, icon: 'tag' },
  { href: '/ogrjev', label: t.ogrjev, icon: 'flame' },
  { href: '/zdravlje', label: t.zdravlje, icon: 'heart' },
  { href: '/profil', label: t.profile, icon: 'user' },
]

const isActive = (path: string, href: string) => (href === '/' ? path === '/' : path.startsWith(href))

/** Top links on wide screens, a tab bar at the bottom on phones. */
export default function Nav() {
  const path = usePathname()
  return (
    <>
      <nav aria-label="Glavni meni" className="topnav">
        <Link href="/akcije" aria-current={isActive(path, '/akcije') ? 'page' : undefined}>
          {t.akcije}
        </Link>
        <Link href="/ogrjev" aria-current={isActive(path, '/ogrjev') ? 'page' : undefined}>
          {t.ogrjev}
        </Link>
        <Link href="/zdravlje" aria-current={isActive(path, '/zdravlje') ? 'page' : undefined}>
          {t.zdravlje}
        </Link>
        <AccountLink />
      </nav>
      <nav aria-label="Meni" className="tabbar">
        {items.map((i) => (
          <Link key={i.href} href={i.href} aria-current={isActive(path, i.href) ? 'page' : undefined}>
            <span className="tab-icon">
              <Icon name={i.icon} />
            </span>
            {i.label}
          </Link>
        ))}
      </nav>
    </>
  )
}
