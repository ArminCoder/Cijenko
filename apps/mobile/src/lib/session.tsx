// Tracks the signed-in user for the whole app and exposes sign-in / sign-out.
import { AccountError, type ApiUser } from '@cijenko/core'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import * as auth from './auth'
import { registerPushToken, unregisterPushToken } from './push'

interface SessionValue {
  user: ApiUser | null
  ready: boolean
  startSignIn: (email: string) => Promise<void>
  verifySignIn: (email: string, code: string) => Promise<void>
  signOut: () => Promise<void>
  refresh: () => Promise<void>
  setUser: (user: ApiUser) => void
}

const Ctx = createContext<SessionValue | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    ;(async () => {
      await auth.loadTokens()
      if (auth.isSignedIn()) {
        try {
          const me = await auth.account.me()
          setUser(me)
          registerPushToken().catch(() => {})
        } catch {
          // refresh token is gone or invalid; stay signed out
        }
      }
      setReady(true)
    })()
  }, [])

  const refresh = useCallback(async () => {
    try {
      setUser(await auth.account.me())
    } catch (err) {
      if (err instanceof AccountError && err.status === 401) setUser(null)
    }
  }, [])

  const value = useMemo<SessionValue>(
    () => ({
      user,
      ready,
      startSignIn: (email) => auth.signInStart(email),
      verifySignIn: async (email, code) => {
        const u = await auth.signInVerify(email, code)
        setUser(u)
        registerPushToken().catch(() => {})
      },
      signOut: async () => {
        await unregisterPushToken().catch(() => {})
        await auth.signOut()
        setUser(null)
      },
      refresh,
      setUser,
    }),
    [user, ready, refresh],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession(): SessionValue {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSession must be used inside SessionProvider')
  return v
}
