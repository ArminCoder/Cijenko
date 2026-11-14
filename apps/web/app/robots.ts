import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/api'

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/trazi', '/korpa', '/skener'] }], sitemap: `${siteUrl}/sitemap.xml` }
}
