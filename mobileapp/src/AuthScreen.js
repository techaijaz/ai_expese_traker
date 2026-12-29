import { useState } from 'react'
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import Icon from './kit/Icon'
import { SITE_URL } from './config'
import { getGoogleCredential } from './google'
import { api } from './session'
import { Button, colors, Field, LinkText, warm } from './ui'
import { validate } from './validate'

const HEADINGS = {
  login: ['Welcome back', 'Sign in to see where your money went.'],
  signup: ['Create your account', 'Start tracking your money in a minute.'],
  forgot: ['Reset your password', 'We will email you a link to set a new one.']
}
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
    <View style={st.card}>
      <View style={st.brand}>
        <Image source={require('../assets/icon.png')} style={st.logo} />
        <Text style={st.name}>Capistat</Text>
      </View>
      <Text style={st.title}>{HEADINGS[mode][0]}</Text>
      <Text style={st.subtitle}>{HEADINGS[mode][1]}</Text>

      {notice && <Text accessibilityLiveRegion="polite" style={[st.notice, notice.good ? st.good : st.bad]}>{notice.text}</Text>}
      {unverified && <Button ghost title="Send the verification email again" busy={busy === 'resend'} onPress={resend} />}

      {mode === 'signup' && (
        <>
          <Field label="First name" placeholder="Aman" value={form.firstName} onChangeText={set('firstName')} autoCapitalize="words" />
          <Field label="Last name" placeholder="Sharma" value={form.lastName} onChangeText={set('lastName')} autoCapitalize="words" />
        </>
      )}
      <Field label="Email" placeholder="you@example.com" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoComplete="email" />
      {mode === 'signup' && <Field label="Phone (optional)" placeholder="10-digit number" value={form.phone} onChangeText={set('phone')} keyboardType="number-pad" maxLength={10} />}
      {mode !== 'forgot' && <Field label="Password" placeholder={mode === 'login' ? 'Enter your password' : 'At least 8 characters'} value={form.password} onChangeText={set('password')} secureTextEntry right={mode === 'login' && <LinkText title="Forgot password?" onPress={() => go('forgot')} />} />}

      {mode === 'signup' && (
        <View style={st.consent}>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: form.consent }} accessibilityLabel="I accept the terms and privacy policy" onPress={() => set('consent')(!form.consent)} style={[st.box, form.consent && st.boxOn]}>
            {form.consent ? <Icon name="Check" size={14} color="#fff" strokeWidth={3} /> : null}
          </Pressable>
          <Text style={st.consentText}>
            I accept the <Text style={st.inline} onPress={() => Linking.openURL(`${SITE_URL}/terms`)}>terms</Text> and <Text style={st.inline} onPress={() => Linking.openURL(`${SITE_URL}/privacy-policy`)}>privacy policy</Text>
          </Text>
        </View>
      )}

      <Button accent title={mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'} busy={busy === 'submit'} onPress={submit} />
      {mode !== 'forgot' && (
        <>
          <View style={st.or}>
            <View style={st.rule} />
            <Text style={st.orText}>or</Text>
            <View style={st.rule} />
          </View>
          <Button ghost icon={require('../assets/google.png')} title="Sign in with Google" busy={busy === 'google'} onPress={google} />
        </>
      )}

      <View style={st.switch}>
        {mode === 'login' ? (
          <>
            <Text style={st.switchText}>New here?</Text>
            <LinkText title="Create an account" onPress={() => go('signup')} />
          </>
        ) : <LinkText title="Back to sign in" onPress={() => go('login')} />}
      </View>
    </View>
  )
}

const st = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 24, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 24, borderWidth: 1, borderColor: '#ececec', boxShadow: '0px 18px 40px -20px rgba(0, 0, 0, 0.18)' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24 },
  logo: { width: 42, height: 42, borderRadius: 12 },
  name: { fontSize: 20, fontWeight: '700', color: warm.ink },
  title: { fontSize: 28, fontWeight: '700', color: warm.ink },
  subtitle: { fontSize: 14, color: warm.mute, marginTop: 4, marginBottom: 20 },
  notice: { padding: 12, borderRadius: 12, marginBottom: 14, lineHeight: 20 },
  good: { backgroundColor: '#e4f5ee', color: colors.good },
  bad: { backgroundColor: '#fdecea', color: colors.bad },
  consent: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: '#f3c29c', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  tick: { color: '#fff', fontWeight: '800' },
  consentText: { flex: 1, color: warm.mute, lineHeight: 20 },
  inline: { color: warm.link, fontWeight: '600' },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20, marginBottom: 14 },
  rule: { flex: 1, height: 1, backgroundColor: warm.line },
  orText: { color: warm.mute, fontSize: 14 },
  switch: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 20 },
  switchText: { color: warm.mute, fontSize: 14 }
})
