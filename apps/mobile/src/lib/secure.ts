// Sign-in tokens, kept in the device keychain (iOS) / keystore (Android) via expo-secure-store.
import * as SecureStore from 'expo-secure-store'

const ACCESS = 'cj_access'
const REFRESH = 'cj_refresh'

export interface StoredTokens {
  access: string | null
  refresh: string | null
}

export async function getTokens(): Promise<StoredTokens> {
  const [access, refresh] = await Promise.all([SecureStore.getItemAsync(ACCESS), SecureStore.getItemAsync(REFRESH)])
  return { access, refresh }
}

export async function setTokens(tokens: { access?: string | null; refresh?: string | null }): Promise<void> {
  if (tokens.access !== undefined) {
    if (tokens.access) await SecureStore.setItemAsync(ACCESS, tokens.access)
    else await SecureStore.deleteItemAsync(ACCESS)
  }
  if (tokens.refresh !== undefined) {
    if (tokens.refresh) await SecureStore.setItemAsync(REFRESH, tokens.refresh)
    else await SecureStore.deleteItemAsync(REFRESH)
  }
}

export async function clearTokens(): Promise<void> {
  await Promise.all([SecureStore.deleteItemAsync(ACCESS), SecureStore.deleteItemAsync(REFRESH)])
}
