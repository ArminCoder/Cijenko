import { t } from '@cijenko/core'
import type { Metadata } from 'next'
import { getMeta } from '@/lib/api'

export const metadata: Metadata = { title: t.about }

export default async function AboutPage() {
  const meta = await getMeta()
  return (
    <article className="prose">
      <h1 className="page-title">{t.about}</h1>
      <p>{t.about1}</p>
      <p>
        {t.about2} {meta.country_name} ({meta.chains.length} {t.stores}). {t.about3}
      </p>
      <p>{t.about4}</p>
      <p className="muted small">{t.disclaimer}</p>
      <p className="small">
        <a href={meta.source.url}>{meta.source.name}</a> · {meta.source.licence}
      </p>
    </article>
  )
}
