// Token handling for the signed-in user. The app calls the Django API directly with a
// bearer token (unlike the website, which keeps tokens in httpOnly cookies on its own
// server). The access token lasts 15 minutes; on a 401 we refresh it once with the
// 30-day refresh token and retry. Tokens live in expo-secure-store.
import { createAccountApi, type ApiUser } from '@cijenko/core'

import { API_BASE } from './env'
import * as secure from './secure'

let access: string | null = null
let refresh: string | null = null
let refreshing: Promise<boolean> | null = null

/** Read tokens from secure storage into memory. Call once on app start. */
export async function loadTokens(): Promise<void> {
  const t = await secure.getTokens()
  access = t.access
  refresh = t.refresh
}

export const isSignedIn = (): boolean => !!refresh

async function doRefresh(): Promise<boolean> {
  if (!refresh) return false
  // One shared refresh even if several requests hit 401 at once.
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ refresh }),
        })
        if (!res.ok) return false
        const data = (await res.json()) as { access: string }
        access = data.access
        await secure.setTokens({ access })
        return true
      } catch {
        return false
      } finally {
        refreshing = null
      }
    })()
  }
  return refreshing
}

/** fetch that adds the bearer token and refreshes once on a 401. */
export const authedFetch: typeof fetch = async (input, init) => {
  const withAuth = (token: string | null): RequestInit => ({
    ...init,
    headers: { ...(init?.headers as Record<string, string> | undefined), ...(token ? { authorization: `Bearer ${token}` } : {}) },
  })
  let res = await fetch(input, withAuth(access))
  if (res.status === 401 && refresh) {
    const ok = await doRefresh()
    res = ok ? await fetch(input, withAuth(access)) : res
  }
  return res
}

// The typed account client from the shared core. Auth is added by authedFetch, so no getToken here.
export const account = createAccountApi({ baseUrl: API_BASE, fetch: authedFetch })

export async function signInStart(email: string): Promise<void> {
  await account.emailStart(email)
}

export async function signInVerify(email: string, code: string): Promise<ApiUser> {
  const r = await account.emailVerify(email, code)
  access = r.access ?? null
  refresh = r.refresh ?? null
  await secure.setTokens({ access, refresh })
  return r.user
}

export async function signOut(): Promise<void> {
  try {
    if (refresh) await account.logout(refresh)
  } catch {
    // ignore: we clear the device either way
  }
  access = null
  refresh = null
  await secure.clearTokens()
}
