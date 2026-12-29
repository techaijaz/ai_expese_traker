import { useCallback, useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import Icon from './kit/Icon'
import { authenticate } from './lock'
import { createStyles, theme } from './theme'
import { Button, LinkText } from './ui'

const WHY = {
  user_cancel: 'Unlock was cancelled. Try again.',
  not_enrolled: 'This phone has no screen lock set up. Set one in Android settings.',
  passcode_not_set: 'This phone has no screen lock set up. Set one in Android settings.',
  lockout: 'Too many tries. Wait a little and try again.'
}

export default function LockScreen({ onUnlock, onLogout }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const unlock = useCallback(async () => {
    setBusy(true)
    setMessage('')
    const result = await authenticate('Unlock Capistat')
    setBusy(false)
    if (result.success) onUnlock()
    else if (result.error !== 'app_cancel' && result.error !== 'system_cancel') setMessage(WHY[result.error] || 'Could not unlock. Try again.')
  }, [onUnlock])

  // Ask for the unlock as soon as the screen opens; the state it sets is the busy flag and message of that request
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { unlock() }, [unlock])

  return (
    <View style={st.wrap}>
      <View style={st.badge}><Icon name="Lock" size={34} color={theme.accent} /></View>
      <Text style={st.title}>Capistat is locked</Text>
      <Text style={st.sub}>Unlock to continue.</Text>
      <View style={st.btn}><Button accent title="Unlock" busy={busy} onPress={unlock} /></View>
      {message ? <Text style={st.error}>{message}</Text> : null}
      <View style={st.link}><LinkText title="Log out instead" onPress={onLogout} /></View>
    </View>
  )
}

const st = createStyles((theme) => ({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  badge: { width: 76, height: 76, borderRadius: 24, backgroundColor: theme.accentGlow, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  lockIcon: { fontSize: 34 },
  title: { fontSize: 24, fontWeight: '800', color: theme.text },
  sub: { color: theme.text2, marginTop: 6, marginBottom: 22 },
  btn: { alignSelf: 'stretch' },
  error: { color: theme.red, marginTop: 14, textAlign: 'center' },
  link: { marginTop: 22 }
}))
