import { t, tokens } from '@cijenko/core'
import { Stack } from 'expo-router'
import * as Notifications from 'expo-notifications'
import { useEffect } from 'react'
import { useColorScheme } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { Loading, ErrorState } from '@/components/ui'
import { hydrateBasket } from '@/lib/basket'
import { MetaProvider } from '@/lib/meta'
import { SessionProvider } from '@/lib/session'

// Show alerts while the app is open too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
})

export default function RootLayout() {
  const dark = useColorScheme() === 'dark'
  const c = dark ? tokens.colorDark : tokens.color

  useEffect(() => {
    hydrateBasket()
  }, [])

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <MetaProvider
          fallback={({ error, retry }) =>
            error ? <ErrorState message={t.loadError} onRetry={retry} retryLabel={t.tryAgain} /> : <Loading label={t.loading} />
          }
        >
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: c.bg },
              headerTintColor: c.ink,
              headerShadowVisible: false,
              contentStyle: { backgroundColor: c.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="proizvod/[barcode]" options={{ title: '' }} />
            <Stack.Screen name="premium" options={{ title: 'Premium', presentation: 'modal' }} />
            <Stack.Screen name="prijava" options={{ title: t.signIn, presentation: 'modal' }} />
          </Stack>
        </MetaProvider>
      </SessionProvider>
    </SafeAreaProvider>
  )
}
