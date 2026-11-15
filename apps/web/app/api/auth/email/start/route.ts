import { NextResponse } from 'next/server'

const API = (process.env.API_URL ?? 'http://localhost:8000/api/v1').replace(/\/$/, '')

export async function POST(req: Request) {
  const res = await fetch(`${API}/auth/email/start`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': req.headers.get('x-forwarded-for') ?? '' },
    body: await req.text(),
    cache: 'no-store',
  })
  const text = await res.text()
  return new NextResponse(text || null, { status: res.status, headers: text ? { 'content-type': 'application/json' } : {} })
}
