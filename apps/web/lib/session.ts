import 'server-only'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

// The browser never sees the tokens: they live in httpOnly cookies and this server
// adds them when it forwards requests to the Django API. A readable "cj_in" cookie
// only tells the page that someone is signed in.

const API = (process.env.API_URL ?? 'http://localhost:8000/api/v1').replace(/\/$/, '')
const ACCESS = 'cj_access'
const REFRESH = 'cj_refresh'
const FLAG = 'cj_in'
const secure = process.env.NODE_ENV === 'production' && !process.env.NEXT_PUBLIC_SITE_URL?.startsWith('http://')

const base = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' }

export function setSession(res: NextResponse, tokens: { access: string; refresh?: string }) {
  res.cookies.set(ACCESS, tokens.access, { ...base, maxAge: 14 * 60 })
  if (tokens.refresh) {
    res.cookies.set(REFRESH, tokens.refresh, { ...base, maxAge: 30 * 24 * 3600 })
    res.cookies.set(FLAG, '1', { ...base, httpOnly: false, maxAge: 30 * 24 * 3600 })
  }
}

export function clearSession(res: NextResponse) {
  for (const name of [ACCESS, REFRESH, FLAG]) res.cookies.set(name, '', { ...base, httpOnly: name !== FLAG, maxAge: 0 })
}

export async function refreshToken() {
  return (await cookies()).get(REFRESH)?.value
}

async function call(method: string, path: string, body: string | undefined, access?: string) {
  return fetch(`${API}/${path}`, {
    method,
    cache: 'no-store',
    headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}), ...(access ? { authorization: `Bearer ${access}` } : {}) },
    body,
  })
}

/** Forward a sign-in request; on success keep the tokens in cookies and give the page only the user. */
export async function signIn(path: string, body: string) {
  const res = await call('POST', path, body)
  const data = await res.json().catch(() => null)
  if (!res.ok) return NextResponse.json(data, { status: res.status })
  const out = NextResponse.json({ user: data.user })
  setSession(out, data)
  return out
}

/** Forward a request for the signed-in user, refreshing the access token when it ran out. */
export async function forward(method: string, path: string, body: string | undefined) {
  const jar = await cookies()
  let access = jar.get(ACCESS)?.value
  const refresh = jar.get(REFRESH)?.value
  if (!access && !refresh) return NextResponse.json({ detail: 'Nisi prijavljen.' }, { status: 401 })

  let renewed: string | null = null
  let res = access ? await call(method, path, body, access) : null
  if (!res || res.status === 401) {
    const r = refresh ? await call('POST', 'auth/refresh', JSON.stringify({ refresh })) : null
    if (!r?.ok) {
      const out = NextResponse.json({ detail: 'Prijava je istekla.' }, { status: 401 })
      clearSession(out)
      return out
    }
    access = renewed = (await r.json()).access as string
    res = await call(method, path, body, access)
  }

  const text = await res.text()
  const out = new NextResponse(text || null, { status: res.status, headers: text ? { 'content-type': 'application/json' } : {} })
  if (renewed) setSession(out, { access: renewed })
  if (method === 'DELETE' && path === 'me' && res.ok) clearSession(out)
  return out
}
