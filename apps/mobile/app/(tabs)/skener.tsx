import { t } from '@cijenko/core'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { Body, Btn, Field, Loading, Muted, Screen } from '@/components/ui'
import { useTheme } from '@/lib/theme'

export default function ScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const router = useRouter()
  const { c, space, radius } = useTheme()
  const [typed, setTyped] = useState('')
  const locked = useRef(false)

  // Allow scanning again each time the tab comes back into view.
  useFocusEffect(
    useCallback(() => {
      locked.current = false
    }, []),
  )

  const open = (barcode: string) => {
    if (locked.current) return
    locked.current = true
    router.push(`/proizvod/${barcode}`)
  }

  if (!permission) return <Loading />

  if (!permission.granted) {
    return (
      <Screen>
        <Body>{t.cameraPermission}</Body>
        <Btn label={t.allowCamera} onPress={requestPermission} />
        <Muted>{t.scanTypeInstead}</Muted>
        <ManualEntry value={typed} onChange={setTyped} onGo={() => typed.trim() && open(typed.trim())} />
      </Screen>
    )
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={({ data }) => open(data)}
      />
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
        <View style={{ width: '70%', aspectRatio: 1.6, borderWidth: 3, borderColor: '#FFFFFF', borderRadius: radius.md, opacity: 0.9 }} />
      </View>
      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: space.lg, gap: space.sm, backgroundColor: c.bg }}>
        <Muted>{t.scanHint}</Muted>
        <ManualEntry value={typed} onChange={setTyped} onGo={() => typed.trim() && open(typed.trim())} />
      </View>
    </View>
  )
}

function ManualEntry({ value, onChange, onGo }: { value: string; onChange: (s: string) => void; onGo: () => void }) {
  const { space } = useTheme()
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
      <View style={{ flex: 1 }}>
        <Field value={value} onChangeText={onChange} placeholder={t.typeBarcode} keyboardType="number-pad" returnKeyType="go" onSubmitEditing={onGo} />
      </View>
      <Btn label={t.open} onPress={onGo} variant="outline" />
    </View>
  )
}
