import { t } from '@cijenko/core'
import type { Metadata, Viewport } from 'next'
import Link from 'next/link'
import ComingSoon from '@/components/ComingSoon'
import Nav from '@/components/Nav'
import { getComingSoon, siteUrl } from '@/lib/api'
import { tokensCss } from '@/lib/tokens-css'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${t.appName} · ${t.titleTagline}`, template: `%s · ${t.appName}` },
  description: t.metaDescription,
  openGraph: { siteName: t.appName, type: 'website', locale: 'bs_BA' },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F3F5F2' },
    { media: '(prefers-color-scheme: dark)', color: '#0E1512' },
  ],
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const comingSoon = await getComingSoon()
  return (
    <html lang="bs">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
        <style dangerouslySetInnerHTML={{ __html: tokensCss }} />
      </head>
      <body>
        {comingSoon ? (
          <ComingSoon />
        ) : (
          <>
            <a href="#main" className="skip">
              {t.skipToContent}
            </a>
            <header className="site-header">
              <div className="wrap header-inner">
                <Link href="/" className="logo">
                  <span className="logo-mark" aria-hidden="true">
                    S
                  </span>
                  {t.appName}
                </Link>
                <Nav />
              </div>
            </header>
            <main id="main" className="wrap main">
              {children}
            </main>
            <footer className="wrap footer">
              <p>{t.disclaimer}</p>
              <p>
                <Link href="/trgovine">{t.chains}</Link> · <Link href="/o-projektu">{t.about}</Link> · <Link href="/premium">Premium</Link>
              </p>
            </footer>
          </>
        )}
      </body>
    </html>
  )
}
