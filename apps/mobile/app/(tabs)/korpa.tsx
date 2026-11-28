import { AccountError, productSlug, t, type ApiBasketPlan, type ApiLimitReached } from '@cijenko/core'
import { useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'

import { Icon } from '@/components/Icon'
import { Body, Btn, Card, H2, Muted, Pill, Screen } from '@/components/ui'
import { api } from '@/lib/api'
import { account } from '@/lib/auth'
import { useBasket } from '@/lib/basket'
import { useMeta } from '@/lib/meta'
import { useSession } from '@/lib/session'
import { useTheme } from '@/lib/theme'

export default function BasketScreen() {
  const { items, setQty, clear } = useBasket()
  const { country, price, meta } = useMeta()
  const { user } = useSession()
  const { c, space } = useTheme()
  const router = useRouter()

  const mine = useMemo(() => user?.favourite_chains.filter((x) => x.country === country).map((x) => x.slug) ?? [], [user, country])
  const [onlyMine, setOnlyMine] = useState(false)
  const chainFilter = onlyMine && mine.length ? mine : undefined
  const [plan, setPlan] = useState<ApiBasketPlan | null>(null)
  const [saved, setSaved] = useState(false)
  const [limit, setLimit] = useState<ApiLimitReached | null>(null)

  const key = items.map((i) => `${i.bc}x${i.qty}`).join(',') + (chainFilter ? `|${chainFilter.join(',')}` : '')

  useEffect(() => {
    if (!items.length) {
      setPlan(null)
      return
    }
    let alive = true
    api
      .basketPlan(
        country,
        items.map((i) => ({ barcode: i.bc, qty: i.qty })),
        chainFilter,
      )
      .then((p) => alive && setPlan(p))
      .catch(() => alive && setPlan(null))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, key])

  if (!items.length) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md }}>
          <Icon name="cart" size={40} color={c.muted} />
          <Muted>{t.basketEmpty}</Muted>
          <Btn label={t.findProducts} onPress={() => router.push('/trazi')} variant="outline" />
        </View>
      </Screen>
    )
  }

  const best = plan?.best_single
  const others = plan?.per_chain.filter((x) => x.chain !== best?.chain && !x.missing.length).slice(0, 4) ?? []
  const chainName = (slug: string) => meta.chains.find((x) => x.slug === slug)?.name ?? slug
  const nameOf = (bc: string) => items.find((x) => x.bc === bc)?.name ?? bc

  async function saveAsList() {
    setLimit(null)
    try {
      await account.createList(
        t.defaultListName,
        items.map((i) => ({ barcode: i.bc, qty: i.qty })),
        country,
      )
      setSaved(true)
    } catch (e) {
      if (e instanceof AccountError && e.limitReached) setLimit(e.limitReached)
    }
  }

  return (
    <Screen>
      {mine.length > 0 && (
        <Pressable onPress={() => setOnlyMine((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Icon name={onlyMine ? 'checkbox' : 'checkbox-off'} size={22} color={onlyMine ? c.green : c.muted} />
          <Body>{t.onlyMyStores}</Body>
        </Pressable>
      )}
      {plan?.unavailable.length ? <Muted>{t.notInMyStores.replace('{n}', String(plan.unavailable.length))}</Muted> : null}

      {best && (
        <Card>
          <Muted>{t.oneStore}</Muted>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <H2>{chainName(best.chain)}</H2>
            <Body style={{ color: c.green, fontWeight: '800' }}>{price(best.total)}</Body>
          </View>
          {others.map((o) => (
            <View key={o.chain} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Muted>{chainName(o.chain)}</Muted>
              <Muted>
                {price(o.total)} · +{price(o.total - best.total)}
              </Muted>
            </View>
          ))}
        </Card>
      )}
      {plan && !best && <Muted>{t.noSingleStore}</Muted>}

      {plan?.split && plan.split.stops.length > 1 && (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <H2>
              {t.splitShopping}: {price(plan.split.total)}
            </H2>
            {best && best.total > plan.split.total ? <Pill label={`${t.save} ${price(best.total - plan.split.total)}`} tone="amber" /> : null}
          </View>
          {plan.split.stops.map((s) => (
            <View key={s.chain} style={{ gap: 2, marginTop: space.sm }}>
              <Body style={{ fontWeight: '700' }}>{chainName(s.chain)}</Body>
              <Muted>{s.items.map((i) => nameOf(i.barcode)).join(', ')}</Muted>
            </View>
          ))}
        </Card>
      )}

      <View style={{ gap: space.sm }}>
        {items.map((x) => (
          <Card key={x.bc}>
            <Pressable onPress={() => router.push(`/proizvod/${productSlug(x.bc, x.name)}`)}>
              <Body style={{ fontWeight: '700' }}>{x.name}</Body>
            </Pressable>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.md }}>
              <Pressable accessibilityLabel={`${t.less}: ${x.name}`} onPress={() => setQty(x.bc, x.qty - 1)}>
                <Icon name="minus" size={24} color={c.ink} />
              </Pressable>
              <Body style={{ fontWeight: '700', minWidth: 24, textAlign: 'center' }}>{x.qty}</Body>
              <Pressable accessibilityLabel={`${t.more}: ${x.name}`} onPress={() => setQty(x.bc, x.qty + 1)}>
                <Icon name="plus" size={24} color={c.ink} />
              </Pressable>
            </View>
          </Card>
        ))}
      </View>
      {plan?.unknown.length ? <Muted>{t.unknownInBasket}</Muted> : null}

      {user ? (
        saved ? (
          <Muted>{t.listSaved}</Muted>
        ) : (
          <Btn label={t.saveAsList} variant="outline" onPress={saveAsList} />
        )
      ) : (
        <Btn label={t.signIn} variant="outline" onPress={() => router.push('/prijava')} />
      )}
      {limit ? <LimitNotice limit={limit} /> : null}

      <Btn label={t.clear} variant="link" onPress={clear} />
    </Screen>
  )

  function LimitNotice({ limit }: { limit: ApiLimitReached }) {
    const msg = limit.limit === 'lists' ? t.limitLists : limit.limit === 'alerts' ? t.limitAlerts : t.limitFavourites
    return (
      <Card>
        <Body>{msg.replace('{max}', String(limit.max))}</Body>
        <Btn label={t.seePremium} onPress={() => router.push('/premium')} />
      </Card>
    )
  }
}
