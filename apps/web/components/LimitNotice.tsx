import { t, type ApiLimitReached } from '@cijenko/core'
import Link from 'next/link'

const what: Record<ApiLimitReached['limit'], string> = {
  alerts: t.limitAlerts,
  lists: t.limitLists,
  favourite_chains: t.limitFavourites,
}

export default function LimitNotice({ limit }: { limit: ApiLimitReached }) {
  return (
    <p className="notice notice-premium" role="status">
      {what[limit.limit].replace('{max}', String(limit.max))} <Link href="/premium">{t.seePremium}</Link>
    </p>
  )
}
