import { useCallback, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from 'react-native'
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

  // while the prompt is open, two soft rings spread out from the fingerprint and fade (nothing turns): the only loader on this screen.
  // The second ring is half a turn behind the first. With "remove animations" on in Android, the rings are not drawn.
  const [pulse] = useState(() => new Animated.Value(0))
  const [still, setStill] = useState(false)
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {}) }, [])
  useEffect(() => {
    if (!busy || still) { pulse.setValue(0); return undefined }
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 2400, easing: Easing.linear, useNativeDriver: true }))
    loop.start()
    return () => loop.stop()
  }, [busy, still, pulse])
  const first = { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }] }
  const second = {
    opacity: pulse.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0.225, 0, 0.45, 0.225] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [1.35, 1.7, 1, 1.35] }) }]
  }

  return (
    <View style={st.wrap}>
      <View style={st.brand}>
        <View style={st.mark}><Icon name="TrendingUp" size={14} color="#fff" /></View>
        <Text style={st.brandName}>Capistat</Text>
      </View>
      <Pressable style={st.ring} onPress={unlock} disabled={busy} accessibilityRole="button" accessibilityLabel="Unlock with fingerprint">
        {busy && !still && <><Animated.View pointerEvents="none" style={[st.ripple, first]} /><Animated.View pointerEvents="none" style={[st.ripple, second]} /></>}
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
  ripple: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 56, borderWidth: 2, borderColor: theme.accent },
  title: { fontSize: 20, fontWeight: '800', color: theme.text, marginTop: 30 },
  sub: { color: theme.text2, marginTop: 6, textAlign: 'center', lineHeight: 20 },
  error: { color: theme.red, backgroundColor: theme.redBg, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14, marginTop: 16, textAlign: 'center', fontSize: 13 },
  out: { position: 'absolute', bottom: 40, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10 },
  outText: { color: theme.text2, fontSize: 13 }
}))
