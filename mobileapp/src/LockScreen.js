import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Easing, Pressable, Text, View } from 'react-native'
import Icon from './kit/Icon'
import { authenticate } from './lock'
import { createStyles, theme } from './theme'

const WHY = {
  user_cancel: 'Unlock was cancelled. Try again.',
  not_enrolled: 'This phone has no screen lock set up. Set one in Android settings.',
  passcode_not_set: 'This phone has no screen lock set up. Set one in Android settings.',
  lockout: 'Too many tries. Wait a little and try again.'
}

export default function LockScreen({ onUnlock, onLogout }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const asking = useRef(false) // one fingerprint prompt at a time: a second call while one is open must do nothing
  // App passes a new onUnlock on every render; keeping the latest one here keeps `unlock` the same function,
  // so the prompt below opens once when the screen opens and not again every time the app re-renders.
  const done = useRef(onUnlock)
  useEffect(() => { done.current = onUnlock })

  const unlock = useCallback(async () => {
    if (asking.current) return
    asking.current = true
    setBusy(true)
    setMessage('')
    let result
    try {
      result = await authenticate('Unlock Capistat')
    } finally {
      asking.current = false
      setBusy(false)
    }
    if (result.success) done.current()
    else if (result.error !== 'app_cancel' && result.error !== 'system_cancel') setMessage(WHY[result.error] || 'Could not unlock. Try again.')
  }, [])

  // Ask for the unlock as soon as the screen opens; the state it sets is the busy flag and message of that request
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { unlock() }, [unlock])

  // the ring around the fingerprint turns while the prompt is open: the only loader on this screen
  const [turn] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!busy) { turn.setValue(0); return undefined }
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 900, easing: Easing.linear, useNativeDriver: true }))
    loop.start()
    return () => loop.stop()
  }, [busy, turn])
  const spin = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] })

  return (
    <View style={st.wrap}>
      <View style={st.brand}>
        <View style={st.mark}><Icon name="TrendingUp" size={14} color="#fff" /></View>
        <Text style={st.brandName}>Capistat</Text>
      </View>
      <Pressable style={st.ring} onPress={unlock} disabled={busy} accessibilityRole="button" accessibilityLabel="Unlock with fingerprint">
        <Animated.View style={[st.halo, busy && st.haloBusy, busy && { transform: [{ rotate: spin }] }]} />
        <Icon name="Fingerprint" size={48} color={theme.accent} />
      </Pressable>
      <Text style={st.title}>{busy ? 'Touch the sensor' : 'Capistat is locked'}</Text>
      <Text style={st.sub}>{busy ? 'Use your fingerprint or screen lock to open Capistat.' : 'Tap the fingerprint to unlock.'}</Text>
      {message ? <Text style={st.error}>{message}</Text> : null}
      <Pressable style={st.out} onPress={onLogout} accessibilityRole="button">
        <Icon name="LogOut" size={15} color={theme.text2} />
        <Text style={st.outText}>Log out instead</Text>
      </Pressable>
    </View>
  )
}

const st = createStyles((theme) => ({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  brand: { position: 'absolute', top: 56, flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 26, height: 26, borderRadius: 8, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 15, fontWeight: '800', color: theme.text },
  ring: { width: 112, height: 112, borderRadius: 56, backgroundColor: theme.bg2, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', top: -9, left: -9, right: -9, bottom: -9, borderRadius: 65, borderWidth: 2, borderColor: theme.accentGlow },
  haloBusy: { borderWidth: 3, borderColor: theme.accentGlow, borderTopColor: theme.accent },
  title: { fontSize: 20, fontWeight: '800', color: theme.text, marginTop: 30 },
  sub: { color: theme.text2, marginTop: 6, textAlign: 'center', lineHeight: 20 },
  error: { color: theme.red, backgroundColor: theme.redBg, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, marginTop: 16, textAlign: 'center', fontSize: 13 },
  out: { position: 'absolute', bottom: 40, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10 },
  outText: { color: theme.text2, fontSize: 13 }
}))
