import { t } from '@cijenko/core'
import { getAdsEnabled } from '@/lib/api'

/**
 * A reserved advertising placement, and the single seam the rest of the app reuses.
 *
 * It renders nothing unless the backend ads master switch (CIJENKO_ADS_ENABLED) is on, and
 * never for Premium subscribers (pass premium). The switch stays off until there is real
 * content and traffic, because ad networks reject thin / "coming soon" pages. When it is on,
 * this is where the ad network code (or a direct sponsor) goes.
 */
export default async function AdSlot({ premium = false }: { premium?: boolean }) {
  if (premium) return null
  const adsEnabled = await getAdsEnabled()
  if (!adsEnabled) return null
  return (
    <aside className="adslot" aria-label={t.adLabel}>
      <span className="adslot-tag">{t.adLabel}</span>
      <span className="adslot-note">{t.adPlaceholder}</span>
    </aside>
  )
}
