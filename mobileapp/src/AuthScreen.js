import { useState } from 'react'
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { SITE_URL } from './config'
import { getGoogleCredential } from './google'
import { api } from './session'
import { Button, colors, Field, LinkText } from './ui'
import { validate } from './validate'

const TITLES = { login: 'Sign in', signup: 'Create your account', forgot: 'Reset your password' }
const EMPTY = { firstName: '', lastName: '', email: '', phone: '', password: '', consent: false }

export default function AuthScreen({ onSignedIn }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState(null) // { text, good }
  const [unverified, setUnverified] = useState(false)

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))
  const go = (next) => { setMode(next); setNotice(null); setUnverified(false); setForm((f) => ({ ...EMPTY, email: f.email })) }

  const run = async (name, task) => {
    setBusy(name)
    setNotice(null)
    try {
      await task()
    } catch (error) {
      setUnverified(error.status === 403)
      setNotice({ text: error.message.replace(' [Resend Link]', '') })
    } finally {
      setBusy('')
    }
  }

  const submit = () => {
    const problem = validate(mode, form)
    if (problem) return setNotice({ text: problem })
    const email = form.email.trim()

    return run('submit', async () => {
      if (mode === 'login') return onSignedIn(await api.login(email, form.password))
      if (mode === 'forgot') {
        await api.forgotPassword(email)
        return setNotice({ good: true, text: 'If that email has an account, a reset link is on its way. Open it, set a new password, then sign in here.' })
      }
      await api.register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email,
        phone: form.phone ? `+91${form.phone}` : '',
        password: form.password,
        consent: 1
      })
      setMode('login')
      setForm({ ...EMPTY, email })
      setNotice({ good: true, text: `We sent a verification link to ${email}. Open it, then sign in here. Check spam too.` })
    })
  }

  const google = () => run('google', async () => {
    const credential = await getGoogleCredential()
    if (credential) onSignedIn(await api.googleLogin(credential))
  })

  const resend = () => run('resend', async () => {
    await api.resendVerification(form.email.trim())
    setUnverified(false)
    setNotice({ good: true, text: 'Verification email sent again.' })
  })

  return (
    <View>
      <View style={st.brand}>
        <Image source={require('../assets/icon.png')} style={st.logo} />
        <Text style={st.name}>Capistat</Text>
      </View>
      <Text style={st.title}>{TITLES[mode]}</Text>

      {notice && <Text accessibilityLiveRegion="polite" style={[st.notice, notice.good ? st.good : st.bad]}>{notice.text}</Text>}
      {unverified && <Button ghost title="Send the verification email again" busy={busy === 'resend'} onPress={resend} />}

      {mode === 'signup' && (
        <>
          <Field label="First name" value={form.firstName} onChangeText={set('firstName')} autoCapitalize="words" />
          <Field label="Last name" value={form.lastName} onChangeText={set('lastName')} autoCapitalize="words" />
        </>
      )}
      <Field label="Email" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoComplete="email" />
      {mode === 'signup' && <Field label="Phone (optional, 10 digits)" value={form.phone} onChangeText={set('phone')} keyboardType="number-pad" maxLength={10} />}
      {mode !== 'forgot' && <Field label="Password" value={form.password} onChangeText={set('password')} secureTextEntry />}
      {mode === 'login' && <View style={st.right}><LinkText title="Forgot password?" onPress={() => go('forgot')} /></View>}

      {mode === 'signup' && (
        <View style={st.consent}>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: form.consent }} accessibilityLabel="I accept the terms and privacy policy" onPress={() => set('consent')(!form.consent)} style={[st.box, form.consent && st.boxOn]}>
            <Text style={st.tick}>{form.consent ? '✓' : ''}</Text>
          </Pressable>
          <Text style={st.consentText}>
            I accept the <Text style={st.inline} onPress={() => Linking.openURL(`${SITE_URL}/terms`)}>terms</Text> and <Text style={st.inline} onPress={() => Linking.openURL(`${SITE_URL}/privacy-policy`)}>privacy policy</Text>
          </Text>
        </View>
      )}

      <Button title={mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'} busy={busy === 'submit'} onPress={submit} />
      {mode !== 'forgot' && <Button ghost title="Continue with Google" busy={busy === 'google'} onPress={google} />}

      <View style={st.switch}>
        {mode === 'login' ? <LinkText title="New here? Create an account" onPress={() => go('signup')} /> : <LinkText title="Back to sign in" onPress={() => go('login')} />}
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 28 },
  logo: { width: 40, height: 40, borderRadius: 11 },
  name: { fontSize: 22, fontWeight: '800', color: colors.ink },
  title: { fontSize: 28, fontWeight: '800', color: colors.ink, marginBottom: 18 },
  notice: { padding: 12, borderRadius: 12, marginBottom: 14, lineHeight: 20 },
  good: { backgroundColor: '#e4f5ee', color: colors.good },
  bad: { backgroundColor: '#fdecea', color: colors.bad },
  right: { alignItems: 'flex-end', marginTop: -6, marginBottom: 4 },
  consent: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  box: { width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: colors.line, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  tick: { color: '#fff', fontWeight: '800' },
  consentText: { flex: 1, color: colors.mute, lineHeight: 20 },
  inline: { color: colors.link, fontWeight: '600' },
  switch: { alignItems: 'center', marginTop: 16 }
})
