'use client'

import { createAccountApi, type ApiUser } from '@cijenko/core'
import { useSyncExternalStore } from 'react'

// Browser side: everything goes through this site's /api routes; cookies carry the session.
export const account = createAccountApi({ baseUrl: '/api' })

const signedInNow = () => document.cookie.split('; ').includes('cj_in=1')

// one shared copy of the signed-in user for every component on the page
let user: ApiUser | null | undefined
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function load() {
  if (!signedInNow()) {
    user = null
    return
  }
  loading ??= account
    .me()
    .then((u) => {
      user = u
    })
    .catch(() => {
      user = null
    })
    .finally(() => {
      loading = null
      emit()
    })
}

function subscribe(l: () => void) {
  listeners.add(l)
  if (user === undefined) load()
  return () => listeners.delete(l)
}

/** undefined while loading, null when signed out */
export function useUser(): ApiUser | null | undefined {
  return useSyncExternalStore(
    subscribe,
    () => (user === undefined && !signedInNow() ? null : user),
    () => undefined,
  )
}

export function setUser(u: ApiUser | null) {
  user = u
  emit()
}

export async function signOut() {
  await fetch('/api/auth/logout', { method: 'POST' })
  setUser(null)
}
