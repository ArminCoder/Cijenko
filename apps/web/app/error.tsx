'use client'

import { t } from '@cijenko/core'

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="stack">
      <h1 className="page-title">{t.errorTitle}</h1>
      <p className="lead">{t.loadError}</p>
      <button type="button" className="btn btn-primary" onClick={reset}>
        {t.tryAgain}
      </button>
    </div>
  )
}
