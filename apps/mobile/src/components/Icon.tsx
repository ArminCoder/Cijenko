// One place that maps the app's semantic icon names to Ionicons (from @expo/vector-icons).
// Screens call <Icon name="cart" .../>; changing the icon set means editing only this map.
import { Ionicons } from '@expo/vector-icons'
import { type ColorValue } from 'react-native'

const map = {
  home: 'home-outline',
  search: 'search-outline',
  scan: 'scan-outline',
  cart: 'cart-outline',
  person: 'person-outline',
  minus: 'remove-outline',
  plus: 'add-outline',
  check: 'checkmark',
  checkbox: 'checkbox',
  'checkbox-off': 'square-outline',
} as const

type IconName = keyof typeof map

export function Icon({ name, size = 20, color }: { name: IconName | string; size?: number; color?: ColorValue }) {
  const ion = (map[name as IconName] ?? 'ellipse-outline') as React.ComponentProps<typeof Ionicons>['name']
  const iconColor = (color == null ? undefined : color) as React.ComponentProps<typeof Ionicons>['color']
  return <Ionicons name={ion} size={size} color={iconColor} />
}
