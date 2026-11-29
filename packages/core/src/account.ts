// Sign-in and the user's own data (lists, alerts, favourite stores).
// The web calls these through its own server (base "/api", tokens in httpOnly cookies);
// the apps call the Django API directly with a bearer token.

import type { ReportInput } from './listings.ts'

export interface ApiUser {
  email: string
  plan: 'free' | 'premium'
  premium_until: string | null
  favourite_chains: { country: string; slug: string; name: string }[]
  date_joined: string
}

/** Sign-in answer. The apps get tokens; the web gets only the user (its server keeps the tokens in cookies). */
export interface ApiSignIn {
  user: ApiUser
  access?: string
  refresh?: string
}

export interface ApiListSummary {
  id: number
  name: string
  item_count: number
  updated_at: string
}

export interface ApiListItem {
  barcode: string
  name: string
  qty: number
  min_price: number | null
  chain_count: number
}

export interface ApiList {
  id: number
  name: string
  updated_at: string
  items: ApiListItem[]
}

export interface ApiAlert {
  id: number
  barcode: string
  name: string
  target_price: number | null
  baseline_price: number
  current_price: number | null
  last_notified_price: number | null
  active: boolean
  created_at: string
}

/** Body of a 403 when the free plan is full; show the premium offer. */
export interface ApiLimitReached {
  code: 'limit_reached'
  limit: 'alerts' | 'lists' | 'favourite_chains'
  max: number
  detail: string
}

export class AccountError extends Error {
  readonly status: number
  readonly body: unknown
  constructor(status: number, body: unknown) {
    super(typeof body === 'object' && body && 'detail' in body ? String((body as { detail: unknown }).detail) : `HTTP ${status}`)
    this.status = status
    this.body = body
  }
  get limitReached(): ApiLimitReached | null {
    const b = this.body as Partial<ApiLimitReached> | null
    return this.status === 403 && b?.code === 'limit_reached' ? (b as ApiLimitReached) : null
  }
}

export interface AccountApiOptions {
  baseUrl: string
  /** apps: returns the current access token; the web leaves it out (cookies) */
  getToken?: () => string | null | Promise<string | null>
  fetch?: typeof fetch
}

export function createAccountApi({ baseUrl, getToken, fetch: f = (...a) => fetch(...a) }: AccountApiOptions) {
  const base = baseUrl.replace(/\/$/, '')

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = getToken ? await getToken() : null
    const res = await f(`${base}/${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        accept: 'application/json',
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
    const text = await res.text()
    const data = text ? JSON.parse(text) : null
    if (!res.ok) throw new AccountError(res.status, data)
    return data as T
  }

  return {
    // sign-in
    emailStart: (email: string) => call<null>('POST', 'auth/email/start', { email }),
    emailVerify: (email: string, code: string) => call<ApiSignIn>('POST', 'auth/email/verify', { email, code }),
    google: (idToken: string) => call<ApiSignIn>('POST', 'auth/google', { id_token: idToken }),
    logout: (refresh?: string) => call<null>('POST', 'auth/logout', refresh ? { refresh } : {}),
    // account
    me: () => call<ApiUser>('GET', 'me'),
    deleteAccount: () => call<null>('DELETE', 'me'),
    setFavourites: (country: string, chains: string[]) => call<ApiUser>('PUT', 'me/favourites', { country, chains }),
    // lists
    lists: () => call<ApiListSummary[]>('GET', 'me/lists'),
    list: (id: number) => call<ApiList>('GET', `me/lists/${id}`),
    createList: (name: string, items: { barcode: string; qty: number }[] = [], country?: string) => call<ApiList>('POST', 'me/lists', { name, items, country }),
    renameList: (id: number, name: string) => call<ApiList>('PATCH', `me/lists/${id}`, { name }),
    deleteList: (id: number) => call<null>('DELETE', `me/lists/${id}`),
    addToList: (id: number, barcode: string, qty = 1) => call<ApiList>('POST', `me/lists/${id}/items`, { barcode, qty }),
    setListQty: (id: number, barcode: string, qty: number) => call<ApiList>('PATCH', `me/lists/${id}/items/${barcode}`, { qty }),
    removeFromList: (id: number, barcode: string) => call<ApiList>('DELETE', `me/lists/${id}/items/${barcode}`),
    // alerts
    alerts: () => call<ApiAlert[]>('GET', 'me/alerts'),
    setAlert: (barcode: string, targetPrice?: number | null) => call<ApiAlert>('POST', 'me/alerts', { barcode, target_price: targetPrice ?? null }),
    deleteAlert: (id: number) => call<null>('DELETE', `me/alerts/${id}`),
    // report a price for a hand-curated category (Ogrjev, Zdravlje); goes to the admin queue
    reportPrice: (input: ReportInput) => call<{ status: string }>('POST', 'me/price-reports', input),
  }
}

export type AccountApi = ReturnType<typeof createAccountApi>
