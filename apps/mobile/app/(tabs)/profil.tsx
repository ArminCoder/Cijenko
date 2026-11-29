import { AccountError, canAdd, limits, t, type ApiAlert, type ApiListSummary } from '@cijenko/core'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Alert, Pressable, View } from 'react-native'

import { Icon } from '@/components/Icon'
import { Body, Btn, Card, H2, Muted, Pill, Screen } from '@/components/ui'
import { account } from '@/lib/auth'
import { useMeta } from '@/lib/meta'
import { useSession } from '@/lib/session'
import { useTheme } from '@/lib/theme'
import { useAsync } from '@/lib/useAsync'

export default function ProfileScreen() {
  const { user, ready, signOut, setUser } = useSession()
  const { country, meta } = useMeta()
  const { c, space } = useTheme()
  const router = useRouter()
  const [limitHit, setLimitHit] = useState(false)

  const lists = useAsync<ApiListSummary[]>(() => (user ? account.lists() : Promise.resolve([])), [user?.email])
  const alerts = useAsync<ApiAlert[]>(() => (user ? account.alerts() : Promise.resolve([])), [user?.email])

  if (!ready)
    return (
      <Screen>
        <Muted>{t.loading}</Muted>
      </Screen>
    )

  if (!user) {
    return (
      <Screen>
        <H2>{t.profile}</H2>
        <Card>
          <Body>{t.signInForFavourites}</Body>
          <Btn label={t.signIn} onPress={() => router.push('/prijava')} />
        </Card>
      </Screen>
    )
  }

  const myChains = user.favourite_chains.filter((x) => x.country === country).map((x) => x.slug)

  async function toggleChain(slug: string) {
    setLimitHit(false)
    const next = myChains.includes(slug) ? myChains.filter((s) => s !== slug) : [...myChains, slug]
    if (!myChains.includes(slug) && user!.plan === 'free' && !canAdd('free', 'favouriteChains', myChains.length)) {
      setLimitHit(true)
      return
    }
    try {
      setUser(await account.setFavourites(country, next))
    } catch (e) {
      if (e instanceof AccountError && e.limitReached) setLimitHit(true)
    }
  }

  async function removeAlert(id: number) {
    await account.deleteAlert(id)
    alerts.reload()
  }

  function confirmDelete() {
    Alert.alert(t.deleteAccount, t.deleteAccountConfirm, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.deleteAccountYes,
        style: 'destructive',
        onPress: async () => {
          await account.deleteAccount()
          await signOut()
        },
      },
    ])
  }

  return (
    <Screen>
      <Card>
        <Muted>{t.signedInAs}</Muted>
        <Body style={{ fontWeight: '700' }}>{user.email}</Body>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Pill label={user.plan === 'premium' ? 'Premium' : t.freePlan} tone={user.plan === 'premium' ? 'green' : 'amber'} />
          {user.plan === 'free' ? <Btn label={t.seePremium} variant="link" onPress={() => router.push('/premium')} /> : null}
        </View>
      </Card>

      <View style={{ gap: space.sm }}>
        <H2>{t.myStores}</H2>
        <Muted>{t.myStoresHint}</Muted>
        {user.plan === 'free' ? <Muted>{t.limitFavourites.replace('{max}', String(limits.free.favouriteChains))}</Muted> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {meta.chains.map((ch) => {
            const on = myChains.includes(ch.slug)
            return (
              <Pressable
                key={ch.slug}
                onPress={() => toggleChain(ch.slug)}
                style={({ pressed }) => [
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    borderRadius: 999,
                    paddingHorizontal: space.md,
                    paddingVertical: space.sm,
                    borderWidth: 1,
                    borderColor: on ? c.green : c.line,
                    backgroundColor: on ? c.greenSoft : c.card,
                  },
                  pressed && { opacity: 0.7 },
                ]}
              >
                {on ? <Icon name="check" size={16} color={c.green} /> : null}
                <Body style={{ color: on ? c.green : c.ink }}>{ch.name}</Body>
              </Pressable>
            )
          })}
        </View>
        {limitHit ? <Btn label={t.seePremium} variant="outline" onPress={() => router.push('/premium')} /> : null}
      </View>

      <View style={{ gap: space.sm }}>
        <H2>{t.myLists}</H2>
        {lists.data && lists.data.length > 0 ? (
          lists.data.map((l) => (
            <Card key={l.id}>
              <Body style={{ fontWeight: '700' }}>{l.name}</Body>
              <Muted>
                {l.item_count} {t.items}
              </Muted>
            </Card>
          ))
        ) : (
          <Muted>{t.noLists}</Muted>
        )}
      </View>

      <View style={{ gap: space.sm }}>
        <H2>{t.myAlerts}</H2>
        {alerts.data && alerts.data.length > 0 ? (
          alerts.data.map((a) => (
            <Card key={a.id}>
              <Body style={{ fontWeight: '700' }}>{a.name}</Body>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Muted>{a.target_price != null ? `${t.target}: ${a.target_price}` : `${t.whenSet}: ${a.baseline_price}`}</Muted>
                <Btn label={t.removeAlert} variant="link" onPress={() => removeAlert(a.id)} />
              </View>
            </Card>
          ))
        ) : (
          <Muted>{t.noAlerts}</Muted>
        )}
      </View>

      <Card>
        <Body style={{ fontWeight: '700' }}>{t.pushOn}</Body>
        <Muted>{t.pushOnHint}</Muted>
      </Card>

      <Btn label={t.signOut} variant="outline" onPress={signOut} />
      <Btn label={t.deleteAccount} variant="link" onPress={confirmDelete} />
    </Screen>
  )
}
