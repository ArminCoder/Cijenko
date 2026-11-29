import { describe, expect, it } from 'vitest'
import type { IndexRow } from './catalog.ts'
import { planBasket } from './basket.ts'
import { fold, search } from './search.ts'
import { longDate, moneyFormatter, pct, shortDate } from './format.ts'
import { canAdd, premiumPrice } from './limits.ts'
import { ApiError, barcodeFromSlug, createApi, productSlug } from './api.ts'
import { AccountError, createAccountApi } from './account.ts'
import { isStale } from './listings.ts'

describe('planBasket', () => {
  const items = [
    {
      bc: 'milk',
      name: 'Mleko',
      qty: 2,
      prices: [
        { c: 'a', r: 120, e: 120 },
        { c: 'b', r: 110, e: 110 },
      ],
    },
    {
      bc: 'flour',
      name: 'Brašno',
      qty: 1,
      prices: [
        { c: 'a', r: 80, e: 80 },
        { c: 'b', r: 95, e: 95 },
        { c: 'c', r: 70, e: 70 },
      ],
    },
  ]

  it('finds the cheapest single store that has everything', () => {
    const plan = planBasket(items)
    expect(plan.bestSingle).toEqual({ chain: 'b', total: 315, missing: [] })
    expect(plan.perChain.map((c) => c.chain)).toEqual(['b', 'a', 'c'])
    expect(plan.perChain.find((c) => c.chain === 'c')!.missing).toEqual(['milk'])
  })

  it('splits the basket by cheapest store per item', () => {
    const plan = planBasket(items)
    expect(plan.split.total).toBe(290)
    expect(plan.split.stops.map((s) => s.chain).sort()).toEqual(['b', 'c'])
  })

  it('handles an empty basket', () => {
    expect(planBasket([])).toMatchObject({ bestSingle: null, perChain: [], split: { total: 0, stops: [] } })
  })
})

describe('search', () => {
  const index: IndexRow[] = [
    ['8600043039788', 'Keks Plazma 400g', 'PLAZMA', '11', 349.99, 359, 3, 1],
    ['7622202257827', 'Čokolada Milka Alpine Milk 250g', 'MILKA', '11', 449.99, 599.99, 3, 1],
    ['8601500115908', 'Mleko dugotrajno Moja Kravica 1.5%', 'MOJA KRAVICA', '1', 118, 166.3, 3, 0],
  ]

  it('ignores diacritics and case', () => {
    expect(fold('Čokolada ĐAK')).toBe('cokolada djak')
    expect(search(index, 'cokolada').map((r) => r[0])).toEqual(['7622202257827'])
  })

  it('needs every word to match', () => {
    expect(search(index, 'plazma 400')).toHaveLength(1)
    expect(search(index, 'plazma 500')).toHaveLength(0)
  })

  it('finds by barcode and filters by category and sale', () => {
    expect(search(index, '8601500')).toHaveLength(1)
    expect(search(index, '', { category: '11' })).toHaveLength(2)
    expect(search(index, '', { onSale: true })).toHaveLength(2)
  })
})

describe('format', () => {
  it('formats money in the local style', () => {
    const km = moneyFormatter('bs-BA', 'BAM')
    expect(km(3.99)).toMatch(/3,99/)
  })
  it('formats dates the local way', () => {
    expect(shortDate('2026-11-25')).toBe('25.11.')
    expect(longDate('2026-11-25T05:17:00Z')).toBe('25.11.2026.')
    expect(pct(200, 150)).toBe(25)
  })
})

describe('limits', () => {
  it('stops free users at the free limit and never premium users', () => {
    expect(canAdd('free', 'alerts', 2)).toBe(true)
    expect(canAdd('free', 'alerts', 3)).toBe(false)
    expect(canAdd('premium', 'alerts', 500)).toBe(true)
    expect(premiumPrice.monthly).toBe(3.99)
  })
})

describe('api helpers', () => {
  it('builds readable product URLs and reads the barcode back', () => {
    expect(productSlug('8600043039788', 'Keks Plazma 400g')).toBe('8600043039788-keks-plazma-400g')
    expect(productSlug('7622202257827', 'Čokolada Milka Alpine Milk 250g')).toBe('7622202257827-cokolada-milka-alpine-milk-250g')
    expect(productSlug('12345678', '!!!')).toBe('12345678')
    expect(barcodeFromSlug('8600043039788-keks-plazma-400g')).toBe('8600043039788')
    expect(barcodeFromSlug('8600043039788')).toBe('8600043039788')
    expect(barcodeFromSlug('keks')).toBeNull()
  })

  it('builds search URLs and reports API errors', async () => {
    const calls: string[] = []
    const fake = (async (url: string) => {
      calls.push(url)
      return new Response(url.includes('missing') ? 'no' : '{"count":0,"results":[]}', { status: url.includes('missing') ? 404 : 200 })
    }) as typeof fetch
    const api = createApi({ baseUrl: 'http://x/api/v1/', fetch: fake })
    await api.search('rs', { q: 'plazma 400', cat: '11', sale: true, page: 2 })
    expect(calls[0]).toBe('http://x/api/v1/rs/search?q=plazma+400&cat=11&sale=1&page=2')
    await expect(api.product('rs', 'missing')).rejects.toBeInstanceOf(ApiError)
  })
})

describe('account api', () => {
  it('sends the bearer token when the app has one and reports plan limits', async () => {
    const seen: RequestInit[] = []
    const fake = (async (_url: string, init: RequestInit) => {
      seen.push(init)
      return new Response(JSON.stringify({ code: 'limit_reached', limit: 'alerts', max: 3, detail: 'x' }), { status: 403 })
    }) as typeof fetch
    const api = createAccountApi({ baseUrl: 'http://x/api/v1', getToken: () => 'tok', fetch: fake })
    const err = await api.setAlert('8600043039788').catch((e) => e)
    expect(err).toBeInstanceOf(AccountError)
    expect(err.limitReached).toEqual({ code: 'limit_reached', limit: 'alerts', max: 3, detail: 'x' })
    expect((seen[0].headers as Record<string, string>).authorization).toBe('Bearer tok')
  })

  it('handles empty answers', async () => {
    const fake = (async () => new Response(null, { status: 204 })) as typeof fetch
    expect(await createAccountApi({ baseUrl: '/api', fetch: fake }).emailStart('a@b.ba')).toBeNull()
  })

  it('reports a price to the admin queue', async () => {
    const seen: { url: string; body: unknown }[] = []
    const fake = (async (url: string, init: RequestInit) => {
      seen.push({ url, body: JSON.parse(String(init.body)) })
      return new Response(JSON.stringify({ status: 'pending' }), { status: 201 })
    }) as typeof fetch
    const api = createAccountApi({ baseUrl: 'http://x/api/v1', getToken: () => 'tok', fetch: fake })
    const out = await api.reportPrice({ country: 'ba', kind: 'ogrjev', item: 'pelet-tona', provider_name: 'X', price: 400 })
    expect(out).toEqual({ status: 'pending' })
    expect(seen[0].url).toBe('http://x/api/v1/me/price-reports')
    expect(seen[0].body).toMatchObject({ country: 'ba', kind: 'ogrjev', item: 'pelet-tona' })
  })
})

describe('isStale', () => {
  const on = new Date('2026-11-29T12:00:00')
  it('is false within the window and true past it', () => {
    expect(isStale('2026-11-20', 30, on)).toBe(false)
    expect(isStale('2026-10-01', 30, on)).toBe(true)
  })
})
