import { t, type ApiSearchRow } from '@cijenko/core'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'

import { ResultRow } from '@/components/ResultRow'
import { Body, Btn, Field, Muted, Screen } from '@/components/ui'
import { api } from '@/lib/api'
import { useMeta } from '@/lib/meta'
import { useTheme } from '@/lib/theme'

export default function SearchScreen() {
  const { country, meta } = useMeta()
  const { c, space } = useTheme()
  const params = useLocalSearchParams<{ cat?: string }>()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string | undefined>(params.cat)
  const [onSale, setOnSale] = useState(false)
  const [rows, setRows] = useState<ApiSearchRow[]>([])
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (params.cat) setCat(params.cat)
  }, [params.cat])

  const key = useMemo(() => `${q.trim()}|${cat ?? ''}|${onSale ? 1 : 0}`, [q, cat, onSale])

  // Reset to page 1 whenever the query changes (debounced for typing).
  useEffect(() => {
    const handle = setTimeout(() => setPage(1), 250)
    return () => clearTimeout(handle)
  }, [key])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(false)
    api
      .search(country, { q: q.trim() || undefined, cat, sale: onSale || undefined, page })
      .then((res) => {
        if (!alive) return
        setTotal(res.count)
        setRows((prev) => (page === 1 ? res.results : [...prev, ...res.results]))
      })
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [country, key, page])

  const selectedCat = cat ? meta.categories.find((x) => x.code === cat) : undefined

  return (
    <Screen>
      <Field value={q} onChangeText={setQ} placeholder={t.searchPlaceholder} autoCorrect={false} autoCapitalize="none" returnKeyType="search" />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Chip label={t.allCategories} active={!cat} onPress={() => setCat(undefined)} />
        {selectedCat ? <Chip label={selectedCat.name} active onPress={() => setCat(undefined)} /> : null}
        <Chip label={t.onlyOnSale} active={onSale} onPress={() => setOnSale((v) => !v)} />
      </View>

      {error ? (
        <Muted>{t.loadError}</Muted>
      ) : rows.length === 0 && !loading ? (
        <Muted>{t.noResults}</Muted>
      ) : (
        <View style={{ gap: space.sm }}>
          {rows.map((row) => (
            <ResultRow key={row.barcode} row={row} />
          ))}
          {rows.length < total ? <Btn label={t.showMore} variant="outline" onPress={() => setPage((p) => p + 1)} /> : null}
          {loading ? <Muted>{t.loading}</Muted> : null}
        </View>
      )}
    </Screen>
  )

  function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          {
            borderRadius: 999,
            paddingHorizontal: space.md,
            paddingVertical: space.sm,
            borderWidth: 1,
            borderColor: active ? c.green : c.line,
            backgroundColor: active ? c.greenSoft : c.card,
          },
          pressed && { opacity: 0.7 },
        ]}
      >
        <Body style={{ color: active ? c.green : c.ink, fontWeight: active ? '700' : '400' }}>{label}</Body>
      </Pressable>
    )
  }
}
