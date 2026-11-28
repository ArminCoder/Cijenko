// Small themed building blocks so screens stay short and consistent. Colours and sizes
// all come from the shared design tokens via useTheme.
import { type ReactNode } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextStyle, type ViewStyle } from 'react-native'

import { useTheme } from '@/lib/theme'

export function Screen({ children, scroll = true, style }: { children: ReactNode; scroll?: boolean; style?: ViewStyle }) {
  const { c, space } = useTheme()
  const inner: ViewStyle = { padding: space.lg, gap: space.md, flexGrow: 1 }
  if (scroll) {
    return (
      <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={[inner, style]} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    )
  }
  return <View style={[{ backgroundColor: c.bg, flex: 1 }, inner, style]}>{children}</View>
}

export function H1({ children }: { children: ReactNode }) {
  const { c, size } = useTheme()
  return <Text style={{ color: c.ink, fontSize: size.xl, fontWeight: '800' }}>{children}</Text>
}

export function H2({ children }: { children: ReactNode }) {
  const { c, size } = useTheme()
  return <Text style={{ color: c.ink, fontSize: size.md, fontWeight: '700' }}>{children}</Text>
}

export function Muted({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const { c, size } = useTheme()
  return <Text style={[{ color: c.muted, fontSize: size.sm }, style]}>{children}</Text>
}

export function Body({ children, style }: { children: ReactNode; style?: TextStyle }) {
  const { c, size } = useTheme()
  return <Text style={[{ color: c.ink, fontSize: size.base }, style]}>{children}</Text>
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { c, radius, space } = useTheme()
  return (
    <View
      style={[
        { backgroundColor: c.card, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line, padding: space.lg, gap: space.sm },
        style,
      ]}
    >
      {children}
    </View>
  )
}

export function Btn({
  label,
  onPress,
  variant = 'primary',
  disabled,
}: {
  label: string
  onPress: () => void
  variant?: 'primary' | 'outline' | 'link'
  disabled?: boolean
}) {
  const { c, radius, size, touch, space } = useTheme()
  const base: ViewStyle = {
    minHeight: touch,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    opacity: disabled ? 0.5 : 1,
  }
  const styles: Record<string, ViewStyle> = {
    primary: { ...base, backgroundColor: c.green },
    outline: { ...base, borderWidth: 1, borderColor: c.line, backgroundColor: 'transparent' },
    link: { ...base, backgroundColor: 'transparent', minHeight: undefined, paddingVertical: space.sm },
  }
  const textColor = variant === 'primary' ? '#FFFFFF' : variant === 'link' ? c.green : c.ink
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles[variant], pressed && { opacity: 0.7 }]}>
      <Text style={{ color: textColor, fontSize: size.base, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}

export function Field(props: React.ComponentProps<typeof TextInput>) {
  const { c, radius, size, touch, space } = useTheme()
  return (
    <TextInput
      placeholderTextColor={c.muted}
      {...props}
      style={[
        {
          minHeight: touch,
          backgroundColor: c.card,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: c.line,
          paddingHorizontal: space.md,
          color: c.ink,
          fontSize: size.base,
        },
        props.style,
      ]}
    />
  )
}

export function Pill({ label, tone = 'green' }: { label: string; tone?: 'green' | 'amber' }) {
  const { c, radius, size, space } = useTheme()
  const bg = tone === 'amber' ? c.amberSoft : c.greenSoft
  const fg = tone === 'amber' ? c.amberText : c.green
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, alignSelf: 'flex-start' }}>
      <Text style={{ color: fg, fontSize: size.xs, fontWeight: '700' }}>{label}</Text>
    </View>
  )
}

export function Loading({ label }: { label?: string }) {
  const { c, space } = useTheme()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md, backgroundColor: c.bg }}>
      <ActivityIndicator color={c.green} />
      {label ? <Muted>{label}</Muted> : null}
    </View>
  )
}

export function ErrorState({ message, onRetry, retryLabel }: { message: string; onRetry?: () => void; retryLabel: string }) {
  const { space } = useTheme()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md }}>
      <Body style={{ textAlign: 'center' }}>{message}</Body>
      {onRetry ? <Btn label={retryLabel} onPress={onRetry} variant="outline" /> : null}
    </View>
  )
}
