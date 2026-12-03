import 'server-only'
import { createApi, moneyFormatter, type ApiMeta } from '@cijenko/core'
import { cache } from 'react'

// Server side: Next.js caches API answers for 5 minutes; the backend imports once a day.
export const api = createApi({
  baseUrl: process.env.API_URL ?? 'http://localhost:8000/api/v1',
  init: { next: { revalidate: 300 } },
})

/** Which country to show comes from the backend, so switching to BiH needs no web redeploy. */
export const getCountry = cache(async () => (await api.config()).country)

/** While on, the whole site shows only the coming-soon landing. Driven by the backend, so
 * turning it off on launch day needs only an API env change, not a web rebuild. */
export const getComingSoon = cache(async () => (await api.config()).coming_soon)

/** Master switch for ad slots. Off until there is real content and traffic. */
export const getAdsEnabled = cache(async () => (await api.config()).ads_enabled)

export const getMeta = cache(async (): Promise<ApiMeta> => api.meta(await getCountry()))

export async function getFormat() {
  const meta = await getMeta()
  return { price: moneyFormatter(meta.locale, meta.currency), meta }
}

/** Hand-curated categories (Ogrjev, Zdravlje) use their own country (BiH, KM). */
export const getListingsCountry = cache(async () => (await api.config()).listings_country)

export const getListingsFormat = cache(async () => {
  const country = await getListingsCountry()
  const meta = await api.meta(country)
  return { country, price: moneyFormatter(meta.locale, meta.currency) }
})

export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
