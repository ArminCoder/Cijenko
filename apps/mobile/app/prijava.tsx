import { AccountError, t } from '@cijenko/core'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { Body, Btn, Field, H1, Muted, Screen } from '@/components/ui'
import { useSession } from '@/lib/session'

export default function SignInScreen() {
  const { startSignIn, verifySignIn } = useSession()
  const router = useRouter()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function sendCode() {
    setError(null)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError(t.loginFailed)
      return
    }
    setBusy(true)
    try {
      await startSignIn(email.trim())
      setStep('code')
    } catch (e) {
      setError(e instanceof AccountError && e.status === 429 ? t.tooManyCodes : t.loginFailed)
    } finally {
      setBusy(false)
    }
  }

  async function verify() {
    setError(null)
    setBusy(true)
    try {
      await verifySignIn(email.trim(), code.trim())
      router.back()
    } catch (e) {
      setError(e instanceof AccountError && e.status === 400 ? t.wrongCode : t.loginFailed)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <H1>{t.signIn}</H1>
      <Muted>{t.signInLead}</Muted>

      {step === 'email' ? (
        <View style={{ gap: 12 }}>
          <Field
            value={email}
            onChangeText={setEmail}
            placeholder={t.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={sendCode}
          />
          <Btn label={t.sendCode} onPress={sendCode} disabled={busy} />
          <Muted>{t.loginPrivacy}</Muted>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Body>
            {t.codeSentTo} {email.trim()}
          </Body>
          <Field value={code} onChangeText={setCode} placeholder={t.code} keyboardType="number-pad" returnKeyType="go" onSubmitEditing={verify} maxLength={6} />
          <Btn label={t.signIn} onPress={verify} disabled={busy} />
          <Btn label={t.otherEmail} variant="link" onPress={() => setStep('email')} />
        </View>
      )}

      {error ? <Muted style={{ color: '#C0392B' }}>{error}</Muted> : null}
    </Screen>
  )
}
