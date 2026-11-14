// Design tokens from the Cijenko screens. Web turns them into CSS variables,
// the apps use them directly in StyleSheet objects.

export const color = {
  ink: '#10201A',
  bg: '#F3F5F2',
  card: '#FFFFFF',
  line: '#DDE3DE',
  muted: '#55635C',
  /** cheapest price, main actions */
  green: '#0B7A4B',
  greenSoft: '#E3F4EA',
  /** sale and saving tags (text on it is ink) */
  amber: '#FFC83D',
  amberSoft: '#FFF1CC',
  amberText: '#8A5200',
} as const

export const colorDark = {
  ink: '#E8EEEA',
  bg: '#0E1512',
  card: '#17201B',
  line: '#26322C',
  muted: '#9AA8A1',
  green: '#3FBF83',
  greenSoft: '#143323',
  amber: '#FFC83D',
  amberSoft: '#3A2E10',
  amberText: '#FFD978',
} as const

export const font = {
  display: "'Bricolage Grotesque', 'Plus Jakarta Sans', system-ui, sans-serif",
  body: "'Plus Jakarta Sans', system-ui, sans-serif",
} as const

/** px */
export const size = { xs: 12, sm: 13, base: 15, md: 18, lg: 26, xl: 34 } as const
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 40 } as const
export const radius = { sm: 10, md: 14, lg: 18, pill: 999 } as const
/** minimum touch target, px */
export const touch = 44
