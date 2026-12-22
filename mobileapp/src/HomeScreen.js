import { useCallback, useEffect, useState } from 'react'
import { Alert, AppState, Linking, PermissionsAndroid, StyleSheet, Text, View } from 'react-native'
import { api } from './session'
import { withoutLock } from './lock'
import LockCard from './LockCard'
import SmsCard from './SmsCard'
import { Button, colors } from './ui'

const SMS = [PermissionsAndroid.PERMISSIONS.RECEIVE_SMS, PermissionsAndroid.PERMISSIONS.READ_SMS]

export default function HomeScreen({ user, onLogout, lock, onLockChange }) {
  const [granted, setGranted] = useState(null)
  const [blocked, setBlocked] = useState(false)
  const [server, setServer] = useState('Checking…')
  const [leaving, setLeaving] = useState(false)

  const check = useCallback(async () => {
    const results = await Promise.all(SMS.map((p) => PermissionsAndroid.check(p)))
    setGranted(results.every(Boolean))
    try {
      // also proves the saved sign-in still works
      await api.request('GET', '/users/self-identification')
      setServer('Connected')
    } catch (error) {
      setServer(error.message)
    }
  }, [])

  useEffect(() => {
    check()
    // the person may have changed the permission in Settings
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check())
    return () => sub.remove()
  }, [check])

  const allow = async () => {
    const result = await withoutLock(() => PermissionsAndroid.requestMultiple(SMS))
    const values = Object.values(result)
    setGranted(values.every((v) => v === PermissionsAndroid.RESULTS.GRANTED))
    setBlocked(values.includes(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN))
  }

  const logout = () => Alert.alert('Log out?', 'You will need to sign in again.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log out', style: 'destructive', onPress: async () => { setLeaving(true); await onLogout() } }
  ])

  return (
    <View>
      <Text style={st.hello}>Hello, {user.firstName}</Text>
      <Text style={st.sub}>{user.email}</Text>

      <View style={st.card}>
        <Text style={st.heading}>SMS access</Text>
        {granted === null ? <Text style={st.body}>Checking…</Text> : granted ? (
          <>
            <Text style={[st.body, st.good]}>✓ Allowed</Text>
            <SmsCard />
          </>
        ) : (
          <>
            <Text style={st.body}>Capistat needs this to add expenses from your bank messages, so you do not have to type them.</Text>
            <Button title="Allow SMS access" onPress={allow} />
            <Text style={st.hint}>
              {blocked ? 'Android has blocked the request. ' : 'No pop-up, or the permission is greyed out? '}
              Open app settings, tap ⋮ at the top right, choose "Allow restricted settings", then allow SMS under Permissions.
            </Text>
            <Button ghost title="Open app settings" onPress={() => Linking.openSettings()} />
          </>
        )}
      </View>

      <LockCard settings={lock} onChange={onLockChange} />

      <View style={st.card}>
        <Text style={st.heading}>Server</Text>
        <Text style={st.body}>{server}</Text>
        <Text style={st.hint}>See and manage your money at app.capistat.com</Text>
        <Button ghost title="Open Capistat on the web" onPress={() => Linking.openURL('https://app.capistat.com')} />
      </View>

      <Button title="Log out" busy={leaving} onPress={logout} />
    </View>
  )
}

const st = StyleSheet.create({
  hello: { fontSize: 28, fontWeight: '800', color: colors.ink },
  sub: { color: colors.mute, marginBottom: 20 },
  card: { backgroundColor: '#fff', borderRadius: 18, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: colors.line },
  heading: { fontSize: 17, fontWeight: '700', color: colors.ink, marginBottom: 6 },
  body: { color: colors.ink, lineHeight: 21, marginBottom: 6 },
  good: { color: colors.good },
  hint: { color: colors.mute, fontSize: 13, lineHeight: 19, marginTop: 10 }
})
