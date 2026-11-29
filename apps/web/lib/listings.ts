import 'server-only'
import { ApiError, type ApiListingItem, type ListingKind } from '@cijenko/core'
import { cache } from 'react'
import { api } from './api'

/** Load one listing item, or null when the API has no such item (404). */
export const loadItem = cache(async (country: string, kind: ListingKind, code: string): Promise<ApiListingItem | null> => {
  try {
    return await api.listingItem(country, kind, code, {}, { next: { revalidate: 300 } })
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
})
