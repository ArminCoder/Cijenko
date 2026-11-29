import { productSlug, t, type ApiDeal, type ApiSale } from '@cijenko/core'
import { useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'

import { Body, Card, ErrorState, H1, H2, Loading, Muted, Pill, Screen } from '@/components/ui'
import { api } from '@/lib/api'
import { useMeta } from '@/lib/meta'
import { useTheme } from '@/lib/theme'
import { useAsync } from '@/lib/useAsync'

export default function HomeScreen() {
  const { country, meta } = useMeta()
  const { space, c } = useTheme()
  const router = useRouter()
  const deals = useAsync(() => api.deals(country), [country])

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <H1>{t.appName}</H1>
        <Muted>{t.tagline}</Muted>
      </View>

      {deals.loading && !deals.data ? (
        <Loading label={t.loading} />
      ) : deals.error ? (
        <ErrorState message={t.loadError} onRetry={deals.reload} retryLabel={t.tryAgain} />
      ) : deals.data ? (
        <>
          {deals.data.spread.length > 0 && (
            <View style={{ gap: space.sm }}>
              <H2>{t.biggestGaps}</H2>
              {deals.data.spread.slice(0, 6).map((d) => (
                <SpreadRow key={d.barcode} d={d} />
              ))}
            </View>
          )}

          {deals.data.sales.length > 0 && (
            <View style={{ gap: space.sm }}>
              <H2>{t.bestSales}</H2>
              {deals.data.sales.slice(0, 6).map((s) => (
                <SaleRow key={s.barcode} s={s} chainName={deals.data!.chains[s.chain] ?? s.chain} />
              ))}
            </View>
          )}
        </>
      ) : null}

      {meta.categories.length > 0 && (
        <View style={{ gap: space.sm }}>
          <H2>{t.categories}</H2>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {meta.categories.map((cat) => (
              <Pressable
                key={cat.code}
                onPress={() => router.push(`/trazi?cat=${encodeURIComponent(cat.code)}`)}
                style={({ pressed }) => [
                  { backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 999, paddingHorizontal: space.md, paddingVertical: space.sm },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Body>{cat.name}</Body>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </Screen>
  )
}

function SpreadRow({ d }: { d: ApiDeal }) {
  const router = useRouter()
  return (
    <Pressable onPress={() => router.push(`/proizvod/${productSlug(d.barcode, d.name)}`)} style={({ pressed }) => [pressed && { opacity: 0.7 }]}>
      <Card>
        <Body style={{ fontWeight: '700' }}>{d.name}</Body>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Muted>
            {t.from} {d.min} · {t.elsewhereUpTo} {d.max}
          </Muted>
          <Pill label={`-${d.pct}%`} tone="amber" />
        </View>
      </Card>
    </Pressable>
  )
}

function SaleRow({ s, chainName }: { s: ApiSale; chainName: string }) {
  const router = useRouter()
  return (
    <Pressable onPress={() => router.push(`/proizvod/${productSlug(s.barcode, s.name)}`)} style={({ pressed }) => [pressed && { opacity: 0.7 }]}>
      <Card>
        <Body style={{ fontWeight: '700' }}>{s.name}</Body>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Muted>
            {chainName}: {s.sale} ({t.regular} {s.regular})
          </Muted>
          <Pill label={`-${s.pct}%`} tone="amber" />
        </View>
      </Card>
    </Pressable>
  )
}
