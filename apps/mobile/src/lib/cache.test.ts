import { afterEach, describe, expect, it, vi } from 'vitest'

// kv is backed by a native module on the phone; use an in-memory stand-in here.
vi.mock('./kv', () => {
  const store = new Map<string, string>()
  return {
    kv: {
      get: async (k: string) => (store.has(k) ? store.get(k)! : null),
      set: async (k: string, v: string) => {
        store.set(k, v)
      },
      del: async (k: string) => {
        store.delete(k)
      },
    },
    kvPersists: true,
  }
})

import { cachedFetch } from './cache'

afterEach(() => vi.unstubAllGlobals())

describe('cachedFetch (offline support)', () => {
  it('caches a successful GET and serves it when the network is down', async () => {
    const url = 'http://api/test-ok'
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ a: 1 }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const first = await cachedFetch(url)
    expect(await first.json()).toEqual({ a: 1 })

    fetchMock.mockRejectedValueOnce(new Error('offline'))
    const second = await cachedFetch(url)
    expect(second.headers.get('x-cijenko-cache')).toBe('1')
    expect(await second.json()).toEqual({ a: 1 })
  })

  it('rethrows when offline with nothing cached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await expect(cachedFetch('http://api/never-seen')).rejects.toThrow()
  })

  it('does not cache non-GET requests', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await cachedFetch('http://api/plan', { method: 'POST' })
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    await expect(cachedFetch('http://api/plan', { method: 'POST' })).rejects.toThrow()
  })
})
