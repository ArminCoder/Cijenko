import { t } from '@cijenko/core'
import AdSlot from './AdSlot'

/** The whole site while CIJENKO_COMING_SOON is on: one calm landing, no navigation. */
export default function ComingSoon() {
  return (
    <div className="soon">
      <div className="soon-card">
        <div className="soon-mark" aria-hidden="true">
          S
        </div>
        <h1 className="soon-title">{t.appName}</h1>
        <p className="soon-lead">{t.soonLead}</p>

        <div className="soon-panel">
          <p className="soon-kicker">{t.soonKicker}</p>
          <p className="soon-text">{t.soonText}</p>
        </div>

        <div className="soon-apps">
          <p className="soon-apps-title">{t.soonAppsTitle}</p>
          <div className="soon-badges">
            <span className="soon-badge" aria-disabled="true">
              {t.soonAppStore}
            </span>
            <span className="soon-badge" aria-disabled="true">
              {t.soonGooglePlay}
            </span>
          </div>
        </div>
      </div>

      <AdSlot />

      <p className="soon-foot">
        © 2026 {t.appName} · {t.soonBack}
      </p>
    </div>
  )
}
