'use client'

import { AccountError, t, type ApiLimitReached } from '@cijenko/core'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { account, useUser } from '@/lib/account'
import Icon from './Icon'
import LimitNotice from './LimitNotice'

/** "Tell me when it gets cheaper": one tap when signed in, otherwise a link to sign in and come back. */
export default function AlertButton({ barcode, path }: { barcode: string; path: string }) {
  const user = useUser()
  const [alertId, setAlertId] = useState<number | null | undefined>(undefined)
  const [limit, setLimit] = useState<ApiLimitReached | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!user) return
    let alive = true
    account
      .alerts()
      .then((all) => alive && setAlertId(all.find((a) => a.barcode === barcode)?.id ?? null))
      .catch(() => alive && setAlertId(null))
    return () => {
      alive = false
    }
  }, [user, barcode])

  if (user === null) {
    return (
      <Link href={`/prijava?dalje=${encodeURIComponent(path)}`} className="btn btn-outline" aria-label={t.alertMe}>
        <Icon name="bell" size={20} />
        <span className="hide-sm">{t.alertMe}</span>
      </Link>
    )
  }

  async function toggle() {
    setBusy(true)
    setLimit(null)
    try {
      if (alertId) {
        await account.deleteAlert(alertId)
        setAlertId(null)
      } else {
        setAlertId((await account.setAlert(barcode)).id)
      }
    } catch (e) {
      if (e instanceof AccountError && e.limitReached) setLimit(e.limitReached)
    } finally {
      setBusy(false)
    }
  }

  const on = !!alertId
  return (
    <>
      <button
        type="button"
        className={on ? 'btn btn-on' : 'btn btn-outline'}
        onClick={toggle}
        disabled={busy || alertId === undefined}
        aria-pressed={on}
        aria-label={on ? t.alertOn : t.alertMe}
      >
        <Icon name={on ? 'check' : 'bell'} size={20} />
        <span className="hide-sm">{on ? t.alertOn : t.alertMe}</span>
      </button>
      {limit && <LimitNotice limit={limit} />}
    </>
  )
}
