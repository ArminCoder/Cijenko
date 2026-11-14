import { premiumPrice, t } from '@cijenko/core'
import type { Metadata } from 'next'
import Icon from '@/components/Icon'

export const metadata: Metadata = { title: 'Premium', description: t.premiumLead }

const km = (n: number) => `${n.toFixed(2).replace('.', ',')} KM`

export default function PremiumPage() {
  const benefits = [
    [t.premiumAlerts, t.premiumAlertsSub],
    [t.premiumHistory, t.premiumHistorySub],
    [t.premiumLists, t.premiumListsSub],
    [t.premiumNoAds, ''],
  ]
  return (
    <div className="premium">
      <span className="pill pill-amber">Cijenko Premium</span>
      <h1 className="page-title">{t.premiumTitle}</h1>
      <p className="lead">{t.premiumLead}</p>
      <ul className="card benefits">
        {benefits.map(([title, sub]) => (
          <li key={title}>
            <span className="check" aria-hidden="true">
              <Icon name="check" size={16} strokeWidth={2.4} />
            </span>
            <span>
              <strong>{title}</strong>
              {sub && <span className="row-sub">{sub}</span>}
            </span>
          </li>
        ))}
      </ul>
      <div className="plans">
        <div className="plan plan-best">
          <span className="pill pill-amber">{t.bestValue}</span>
          <span>{t.yearly}</span>
          <strong className="plan-price">{km(premiumPrice.yearly)}</strong>
          <span className="row-sub">
            {km(premiumPrice.yearly / 12)} {t.perMonth}
          </span>
        </div>
        <div className="plan">
          <span>{t.monthly}</span>
          <strong className="plan-price">{km(premiumPrice.monthly)}</strong>
          <span className="row-sub">{t.cancelAnytime}</span>
        </div>
      </div>
      <p className="notice">{t.premiumSoon}</p>
    </div>
  )
}
