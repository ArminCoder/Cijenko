'use client'

import { t } from '@cijenko/core'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import BasketCount from './BasketCount'
import Icon, { type IconName } from './Icon'

const items: { href: string; label: string; icon: IconName }[] = [
  { href: '/', label: t.home, icon: 'home' },
  { href: '/trazi', label: t.search, icon: 'search' },
  { href: '/skener', label: t.scan, icon: 'scan' },
  { href: '/korpa', label: t.basket, icon: 'basket' },
  { href: '/trgovine', label: t.chains, icon: 'store' },
]

const isActive = (path: string, href: string) => (href === '/' ? path === '/' : path.startsWith(href))

/** Top links on wide screens, a tab bar at the bottom on phones (same tabs as the apps). */
export default function Nav() {
  const path = usePathname()
  return (
    <>
      <nav aria-label="Glavni meni" className="topnav">
        {items.slice(2).map((i) => (
          <Link key={i.href} href={i.href} aria-current={isActive(path, i.href) ? 'page' : undefined}>
            {i.label}
            {i.href === '/korpa' && <BasketCount />}
          </Link>
        ))}
      </nav>
      <nav aria-label="Meni" className="tabbar">
        {items.map((i) => (
          <Link key={i.href} href={i.href} aria-current={isActive(path, i.href) ? 'page' : undefined}>
            <span className="tab-icon">
              <Icon name={i.icon} />
              {i.href === '/korpa' && <BasketCount />}
            </span>
            {i.label}
          </Link>
        ))}
      </nav>
    </>
  )
}
