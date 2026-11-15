import { NextResponse } from 'next/server'
import { clearSession, refreshToken } from '@/lib/session'

const API = (process.env.API_URL ?? 'http://localhost:8000/api/v1').replace(/\/$/, '')

export async function POST() {
  const refresh = await refreshToken()
  if (refresh) {
    await fetch(`${API}/auth/logout`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refresh }),
      cache: 'no-store',
    }).catch(() => null)
  }
  const out = new NextResponse(null, { status: 204 })
  clearSession(out)
  return out
}
