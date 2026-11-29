// One product in a search result or list: tap to open its price comparison.
import { productSlug, t, type ApiSearchRow } from '@cijenko/core'
import { useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'

import { useMeta } from '@/lib/meta'
import { useTheme } from '@/lib/theme'
import { Body, Muted, Pill } from './ui'

export function ResultRow({ row }: { row: ApiSearchRow }) {
  const router = useRouter()
  const { price } = useMeta()
  const { c, radius, space } = useTheme()
  const range = row.max_price > row.min_price ? `${price(row.min_price)} – ${price(row.max_price)}` : price(row.min_price)

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/proizvod/${productSlug(row.barcode, row.name)}`)}
      style={({ pressed }) => [
        { backgroundColor: c.card, borderRadius: radius.md, borderColor: c.line, borderWidth: 1, padding: space.md, gap: 4 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Body style={{ fontWeight: '700' }}>{row.name}</Body>
      {row.brand ? <Muted>{row.brand}</Muted> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
        <Body style={{ color: c.green, fontWeight: '700' }}>
          {t.from} {range}
        </Body>
        {row.on_sale ? <Pill label={t.sale} tone="amber" /> : null}
      </View>
    </Pressable>
  )
}
