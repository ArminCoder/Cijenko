import { productSlug } from '@cijenko/core'
import type { MetadataRoute } from 'next'
import { api, getCountry, getMeta, siteUrl } from '@/lib/api'

export const revalidate = 3600

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const country = await getCountry()
  const [meta, products] = await Promise.all([getMeta(), api.sitemap(country)])
  return [
    { url: `${siteUrl}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${siteUrl}/trgovine`, changeFrequency: 'daily' },
    ...meta.categories.map((c) => ({ url: `${siteUrl}/kategorija/${c.code}`, changeFrequency: 'daily' as const })),
    ...products.map((p) => ({ url: `${siteUrl}/proizvod/${productSlug(p.barcode, p.name)}`, lastModified: p.updated_at, changeFrequency: 'daily' as const })),
  ]
}
