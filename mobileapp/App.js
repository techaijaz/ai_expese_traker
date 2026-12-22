import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, AppState, KeyboardAvoidingView, ScrollView, StatusBar, StyleSheet, View } from 'react-native'
import AuthScreen from './src/AuthScreen'
import { googleSignOut } from './src/google'
import HomeScreen from './src/HomeScreen'
import { loadLock, lockPaused } from './src/lock'
import { shouldLock } from './src/lockPolicy'
import LockScreen from './src/LockScreen'
import { api } from './src/session'
import { colors } from './src/ui'

export default function App() {
  const [user, setUser] = useState(undefined) // undefined = still reading the saved sign-in
  const [lock, setLock] = useState(null) // null = still reading the lock setting
  const [locked, setLocked] = useState(true) // starts locked, so a cold start never flashes the app
  const leftAt = useRef(null)
  const lockRef = useRef(lock)
  lockRef.current = lock

  useEffect(() => {
    loadLock().then((settings) => { setLock(settings); setLocked(settings.on) })
    const sub = AppState.addEventListener('change', (state) => {
      if (lockPaused()) return
      if (state === 'background') leftAt.current = Date.now()
      else if (state === 'active' && lockRef.current && shouldLock({ ...lockRef.current, leftAt: leftAt.current, now: Date.now() })) setLocked(true)
    })
    return () => sub.remove()
  }, [])

  useEffect(() => {
    api.onSignedOut(() => setUser(null))
    api.restore().then(setUser, () => setUser(null))
  }, [])

  const logout = async () => {
    await api.logout()
    await googleSignOut()
    setUser(null)
  }

  const showLock = user && lock?.on && locked

  return (
    <KeyboardAvoidingView style={st.screen} behavior="padding">
      <StatusBar barStyle="dark-content" />
      {user === undefined || lock === null ? (
        <View style={st.center}><ActivityIndicator size="large" color={colors.brand} /></View>
      ) : showLock ? (
        <LockScreen onUnlock={() => setLocked(false)} onLogout={logout} />
      ) : (
        <ScrollView contentContainerStyle={[st.content, !user && st.centred]} keyboardShouldPersistTaps="handled">
          {user ? <HomeScreen user={user} onLogout={logout} lock={lock} onLockChange={setLock} /> : <AuthScreen onSignedIn={setUser} />}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  )
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingTop: StatusBar.currentHeight || 24 },
  center: { flex: 1, justifyContent: 'center' },
  centred: { flexGrow: 1, justifyContent: 'center' },
  content: { padding: 22, paddingTop: 24, paddingBottom: 48 }
})
