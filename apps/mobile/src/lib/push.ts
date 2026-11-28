// Registers this phone for price-alert push notifications. The Expo push token goes to
// the backend (POST me/devices); send_price_alerts then pushes to it next to the email.
// Getting a real token needs an EAS project id and a dev/standalone build, so in Expo Go
// or the simulator this quietly does nothing. Callers wrap it in .catch().
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

import { authedFetch } from './auth'
import { API_BASE } from './env'

let current: string | null = null

const platform = (): 'ios' | 'android' => (Platform.OS === 'android' ? 'android' : 'ios')

export async function registerPushToken(): Promise<void> {
  const existing = await Notifications.getPermissionsAsync()
  let granted = existing.granted
  if (!granted && existing.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted
  if (!granted) return

  const { data: token } = await Notifications.getExpoPushTokenAsync()
  current = token
  await authedFetch(`${API_BASE}/me/devices`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, platform: platform() }),
  })
}

export async function unregisterPushToken(): Promise<void> {
  if (!current) return
  const token = current
  current = null
  await authedFetch(`${API_BASE}/me/devices`, {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token }),
  })
}
