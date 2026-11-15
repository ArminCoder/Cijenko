'use client'

import { AccountError, t, type ApiUser } from '@cijenko/core'
import Script from 'next/script'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { account, setUser } from '@/lib/account'

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID

declare global {
  interface Window {
    google?: { accounts: { id: { initialize(o: object): void; renderButton(el: HTMLElement, o: object): void } } }
  }
}

/** Sign in with a 6-digit code sent by email, or with Google when it is set up. */
export default function LoginForm({ next }: { next: string }) {
  const router = useRouter()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const done = (user: ApiUser) => {
    setUser(user)
    router.push(next)
    router.refresh()
  }

  async function sendCode(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await account.emailStart(email.trim())
      setStep('code')
    } catch (err) {
      setError(err instanceof AccountError && err.status === 429 ? t.tooManyCodes : t.loginFailed)
    } finally {
      setBusy(false)
    }
  }

  async function checkCode(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      done((await account.emailVerify(email.trim(), code.trim())).user)
    } catch {
      setError(t.wrongCode)
      setBusy(false)
    }
  }

  function initGoogle() {
    const el = document.getElementById('google-button')
    if (!window.google || !el || !GOOGLE_CLIENT_ID) return
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async (r: { credential: string }) => {
        try {
          done((await account.google(r.credential)).user)
        } catch {
          setError(t.loginFailed)
        }
      },
    })
    window.google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'continue_with', width: 320 })
  }

  return (
    <div className="login stack">
      {step === 'email' ? (
        <form className="stack" onSubmit={sendCode}>
          <label className="field">
            <span>{t.email}</span>
            <input id="email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {t.sendCode}
          </button>
        </form>
      ) : (
        <form className="stack" onSubmit={checkCode}>
          <p className="muted">
            {t.codeSentTo} <strong>{email}</strong>
          </p>
          <label className="field">
            <span>{t.code}</span>
            <input
              id="code"
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\s*\d{6}\s*"
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoFocus
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {t.signIn}
          </button>
          <button type="button" className="btn-link" onClick={() => setStep('email')}>
            {t.otherEmail}
          </button>
        </form>
      )}
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
      {GOOGLE_CLIENT_ID && step === 'email' && (
        <>
          <p className="divider">
            <span>{t.or}</span>
          </p>
          <div id="google-button" />
          <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onLoad={initGoogle} />
        </>
      )}
      <p className="muted small">{t.loginPrivacy}</p>
    </div>
  )
}
