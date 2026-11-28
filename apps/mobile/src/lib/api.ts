// The public (no sign-in) API client from the shared core, using the offline-aware fetch.
import { createApi } from '@cijenko/core'

import { cachedFetch } from './cache'
import { API_BASE } from './env'

export const api = createApi({ baseUrl: API_BASE, fetch: cachedFetch })
