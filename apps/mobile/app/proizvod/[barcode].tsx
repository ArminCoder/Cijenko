import { AccountError, ApiError, barcodeFromSlug, longDate, t, type ApiChainPrice, type ApiProduct } from '@cijenko/core'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { Body, Btn, Card, ErrorState, H1, Loading, Muted, Pill, Screen } from '@/components/ui'
import { api } from '@/lib/api'
import { account } from '@/lib/auth'
import { useBasket } from '@/lib/basket'
import { useMeta } from '@/lib/meta'
import { useSession } from '@/lib/session'
import { useTheme } from '@/lib/theme'
import { useAsync } from '@/lib/useAsync'

export default function ProductScreen() {
  const { barcode: slug } = useLocalSearchParams<{ barcode: string }>()
  const barcode = barcodeFromSlug(slug ?? '') ?? slug ?? ''
  const { country, price } = useMeta()
  const router = useRouter()

  const state = useAsync<ApiProduct>(() => api.product(country, barcode), [country, barcode])

  if (state.loading && !state.data) return <Loading label={t.loading} />

  if (state.error) {
    const notFound = state.errorValue instanceof ApiError && state.errorValue.status === 404
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        {notFound ? (
          <View style={{ gap: 12, alignItems: 'center', marginTop: 40 }}>
            <Body style={{ fontWeight: '700' }}>{t.notFound}</Body>
            <Muted>{barcode}</Muted>
            <Btn label={t.findProducts} onPress={() => router.push('/trazi')} variant="outline" />
          </View>
        ) : (
          <ErrorState message={t.loadError} onRetry={state.reload} retryLabel={t.tryAgain} />
        )}
      </Screen>
    )
  }

  const p = state.data!
  const prices = [...p.prices].sort((a, b) => a.effective - b.effective)

  return (
    <Screen>
      <Stack.Screen options={{ title: p.brand || t.appName }} />
      <View style={{ gap: 4 }}>
        <H1>{p.name}</H1>
        {p.unit ? <Muted>{p.unit}</Muted> : null}
        <Muted>
          {t.barcode}: {p.barcode}
        </Muted>
      </View>

      <Actions barcode={p.barcode} name={p.name} />

      <View style={{ gap: 8 }}>
        <Body style={{ fontWeight: '700' }}>{t.pricesByStore}</Body>
        {prices.map((cp, i) => (
          <ChainPriceRow key={cp.chain} cp={cp} cheapest={i === 0} price={price} />
        ))}
      </View>
    </Screen>
  )
}

function ChainPriceRow({ cp, cheapest, price }: { cp: ApiChainPrice; cheapest: boolean; price: (n: number) => string }) {
  const { c } = useTheme()
  return (
    <Card style={cheapest ? { borderColor: c.green } : undefined}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ gap: 2 }}>
          <Body style={{ fontWeight: '700' }}>{cp.chain_name}</Body>
          {cp.sale != null ? (
            <Muted>
              {t.regular}: {price(cp.regular)}
              {cp.sale_until ? ` · ${t.saleUntil} ${longDate(cp.sale_until)}` : ''}
            </Muted>
          ) : null}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Body style={{ fontWeight: '800', color: cheapest ? c.green : c.ink }}>{price(cp.effective)}</Body>
          {cheapest ? <Pill label={t.cheapestAt.replace(' u', '')} /> : cp.sale != null ? <Pill label={t.sale} tone="amber" /> : null}
        </View>
      </View>
    </Card>
  )
}

function Actions({ barcode, name }: { barcode: string; name: string }) {
  const basket = useBasket()
  const { user } = useSession()
  const router = useRouter()
  const { space } = useTheme()
  const [watching, setWatching] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const inBasket = basket.has(barcode)

  async function toggleAlert() {
    if (!user) {
      router.push('/prijava')
      return
    }
    try {
      await account.setAlert(barcode)
      setWatching(true)
      setNote(t.alertOn)
    } catch (e) {
      if (e instanceof AccountError && e.limitReached) router.push('/premium')
    }
  }

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Btn label={inBasket ? t.inBasket : t.addToBasket} variant={inBasket ? 'outline' : 'primary'} onPress={() => basket.add({ bc: barcode, name })} />
        </View>
        <Btn label={watching ? t.alertOn : t.alertMe} variant="outline" onPress={toggleAlert} />
      </View>
      {note ? <Muted>{note}</Muted> : null}
    </View>
  )
}
