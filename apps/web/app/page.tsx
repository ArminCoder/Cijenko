import { t } from '@cijenko/core'
import Link from 'next/link'

export const revalidate = 300

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>{t.heroTitle}</h1>
        <p className="lead">{t.heroLead}</p>
      </section>

      <section aria-label="Kategorije" className="stack">
        <div className="home-cards">
          <Link href="/akcije" className="card home-card">
            <h2>{t.akcije}</h2>
            <p className="muted">{t.akcijeCard}</p>
          </Link>
          <Link href="/ogrjev" className="card home-card">
            <h2>{t.ogrjev}</h2>
            <p className="muted">{t.ogrjevTagline}</p>
          </Link>
          <Link href="/zdravlje" className="card home-card">
            <h2>{t.zdravlje}</h2>
            <p className="muted">{t.zdravljeTagline}</p>
          </Link>
        </div>
      </section>

      <p className="muted home-soon">{t.groceriesSoon}</p>
    </>
  )
}
