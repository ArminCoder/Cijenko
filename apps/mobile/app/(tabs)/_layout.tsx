import { t, tokens } from '@cijenko/core'
import { Tabs } from 'expo-router'
import { useColorScheme } from 'react-native'

import { Icon } from '@/components/Icon'
import { useBasket } from '@/lib/basket'

export default function TabsLayout() {
  const dark = useColorScheme() === 'dark'
  const c = dark ? tokens.colorDark : tokens.color
  const { count } = useBasket()

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.ink,
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: c.bg },
        tabBarActiveTintColor: c.green,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t.home, tabBarIcon: ({ color, size }) => <Icon name="home" color={color} size={size} /> }} />
      <Tabs.Screen name="trazi" options={{ title: t.search, tabBarIcon: ({ color, size }) => <Icon name="search" color={color} size={size} /> }} />
      <Tabs.Screen name="skener" options={{ title: t.scanTab, tabBarIcon: ({ color, size }) => <Icon name="scan" color={color} size={size} /> }} />
      <Tabs.Screen
        name="korpa"
        options={{ title: t.basket, tabBarBadge: count || undefined, tabBarIcon: ({ color, size }) => <Icon name="cart" color={color} size={size} /> }}
      />
      <Tabs.Screen name="profil" options={{ title: t.profile, tabBarIcon: ({ color, size }) => <Icon name="person" color={color} size={size} /> }} />
    </Tabs>
  )
}
