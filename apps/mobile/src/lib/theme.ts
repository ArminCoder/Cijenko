// Design tokens from the shared core, picked for the phone's light or dark mode.
import { tokens } from '@cijenko/core'
import { useColorScheme } from 'react-native'

export type Colors = Record<keyof typeof tokens.color, string>

export interface Theme {
  c: Colors
  dark: boolean
  size: typeof tokens.size
  space: typeof tokens.space
  radius: typeof tokens.radius
  touch: number
}

export function useTheme(): Theme {
  const scheme = useColorScheme()
  const dark = scheme === 'dark'
  return {
    c: dark ? tokens.colorDark : tokens.color,
    dark,
    size: tokens.size,
    space: tokens.space,
    radius: tokens.radius,
    touch: tokens.touch,
  }
}
