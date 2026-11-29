// A fetch wrapper that caches successful GET answers and serves them when the network
// is down, so search results and product pages a shopper already opened still work on a
// weak signal in the shop. POST (the basket planner) is never cached.
import { kv } from './kv'

export const cachedFetch: typeof fetch = async (input, init) => {
  const method = (init?.method ?? 'GET').toUpperCase()
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : (input as Request).url
  if (method !== 'GET') return fetch(input, init)

  const key = `cache:${url}`
  try {
    const res = await fetch(input, init)
    if (res.ok) {
      const text = await res.text()
      await kv.set(key, text)
      return new Response(text, { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return res
  } catch (err) {
    const cached = await kv.get(key)
    if (cached != null) return new Response(cached, { status: 200, headers: { 'content-type': 'application/json', 'x-cijenko-cache': '1' } })
    throw err
  }
}
