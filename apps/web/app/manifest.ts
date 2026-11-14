import { t } from '@cijenko/core'
import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: t.appName,
    short_name: t.appName,
    description: t.metaDescription,
    start_url: '/',
    display: 'standalone',
    background_color: '#F3F5F2',
    theme_color: '#0B7A4B',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  }
}
