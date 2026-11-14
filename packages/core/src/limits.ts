// Free vs premium limits. The backend enforces them; web and apps use them to
// show the right message before the user hits a limit.

export type Plan = 'free' | 'premium'

export const limits = {
  free: { alerts: 3, lists: 1, favouriteChains: 2, historyDays: 30, ads: true },
  premium: { alerts: Infinity, lists: Infinity, favouriteChains: Infinity, historyDays: Infinity, ads: false },
} as const satisfies Record<Plan, { alerts: number; lists: number; favouriteChains: number; historyDays: number; ads: boolean }>

export const premiumPrice = { monthly: 3.99, yearly: 29.99, currency: 'BAM', trialDays: 14 } as const

export const canAdd = (plan: Plan, kind: 'alerts' | 'lists' | 'favouriteChains', current: number) => current < limits[plan][kind]
