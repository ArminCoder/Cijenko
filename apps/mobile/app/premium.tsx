import { premiumPrice, t } from '@cijenko/core'
import { View } from 'react-native'

import { Icon } from '@/components/Icon'
import { Body, Card, H1, Muted, Pill, Screen } from '@/components/ui'
import { km } from '@/lib/money'
import { useTheme } from '@/lib/theme'

export default function PremiumScreen() {
  const { c, space } = useTheme()

  const features: [string, string][] = [
    [t.premiumAlerts, t.premiumAlertsSub],
    [t.premiumHistory, t.premiumHistorySub],
    [t.premiumLists, t.premiumListsSub],
    [t.premiumNoAds, ''],
  ]

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <H1>{t.premiumTitle}</H1>
        <Muted>{t.premiumLead}</Muted>
      </View>

      <Card>
        {features.map(([title, sub]) => (
          <View key={title} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
            <Icon name="check" size={20} color={c.green} />
            <View style={{ flex: 1 }}>
              <Body style={{ fontWeight: '700' }}>{title}</Body>
              {sub ? <Muted>{sub}</Muted> : null}
            </View>
          </View>
        ))}
      </Card>

      <View style={{ flexDirection: 'row', gap: space.md }}>
        <Card style={{ flex: 1, alignItems: 'center' }}>
          <Muted>{t.monthly}</Muted>
          <Body style={{ fontWeight: '800', fontSize: 22 }}>{km(premiumPrice.monthly)}</Body>
          <Muted>{t.perMonth}</Muted>
        </Card>
        <Card style={{ flex: 1, alignItems: 'center', borderColor: c.green }}>
          <Pill label={t.bestValue} />
          <Muted>{t.yearly}</Muted>
          <Body style={{ fontWeight: '800', fontSize: 22 }}>{km(premiumPrice.yearly)}</Body>
          <Muted>{t.cancelAnytime}</Muted>
        </Card>
      </View>

      <Card>
        <Body style={{ textAlign: 'center' }}>{t.premiumSoon}</Body>
      </Card>
    </Screen>
  )
}
