import { t } from '@cijenko/core'

/**
 * A reserved advertising placement. For now it is a quiet placeholder: no ad network runs
 * yet (that waits for real content and traffic). It marks where ads will go, and it is the
 * single seam the rest of the app reuses. Premium subscribers never see it: pass premium.
 */
export default function AdSlot({ premium = false }: { premium?: boolean }) {
  if (premium) return null
  return (
    <aside className="adslot" aria-label={t.adLabel}>
      <span className="adslot-tag">{t.adLabel}</span>
      <span className="adslot-note">{t.adPlaceholder}</span>
    </aside>
  )
}
