import { productSlug, type ListingKind } from '@cijenko/core'
import type { MetadataRoute } from 'next'
import { api, getCountry, getListingsCountry, getMeta, siteUrl } from '@/lib/api'

export const revalidate = 3600

async function listingUrls(kind: ListingKind): Promise<MetadataRoute.Sitemap> {
  const cat = await api.listingCatalog(await getListingsCountry(), kind)
  const items = cat.categories.flatMap((c) => c.items)
  return [
    { url: `${siteUrl}/${kind}`, changeFrequency: 'weekly' as const },
    ...items.map((it) => ({ url: `${siteUrl}/${kind}/${it.code}`, changeFrequency: 'weekly' as const })),
  ]
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const country = await getCountry()
  const [meta, products, ogrjev, zdravlje] = await Promise.all([getMeta(), api.sitemap(country), listingUrls('ogrjev'), listingUrls('zdravlje')])
  return [
    { url: `${siteUrl}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${siteUrl}/trgovine`, changeFrequency: 'daily' },
    ...meta.categories.map((c) => ({ url: `${siteUrl}/kategorija/${c.code}`, changeFrequency: 'daily' as const })),
    ...ogrjev,
    ...zdravlje,
    ...products.map((p) => ({ url: `${siteUrl}/proizvod/${productSlug(p.barcode, p.name)}`, lastModified: p.updated_at, changeFrequency: 'daily' as const })),
  ]
}
