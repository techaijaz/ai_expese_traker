import { useEffect, useRef, useState } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ActivityIndicator, AppState, BackHandler, KeyboardAvoidingView, Modal, ScrollView, StatusBar, View } from 'react-native'
import AuthScreen from './src/AuthScreen'
import { setRegion } from './src/format'
import { googleSignOut } from './src/google'
import { loadLock, lockPaused } from './src/lock'
import { shouldLock } from './src/lockPolicy'
import LockScreen from './src/LockScreen'
import Onboarding from './src/screens/Onboarding'
import { regionFrom } from './src/regions'
import { api } from './src/session'
import Shell from './src/shell/Shell'
import { useLook } from './src/look'
import { createStyles, theme } from './src/theme'

export default function App() {
  const [user, setUser] = useState(undefined) // undefined = still reading the saved sign-in
  const [lock, setLock] = useState(null) // null = still reading the lock setting
  const [locked, setLocked] = useState(true) // starts locked, so a cold start never flashes the app
  const [shellKey, setShellKey] = useState(0) // a new key starts the shell over (after Erase data)
  const look = useLook(user) // the signed-in person's Theme and Accent; every screen below reads it
  const leftAt = useRef(null)
  const lockRef = useRef(lock)
  useEffect(() => { lockRef.current = lock })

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

  // currency and date format come from the saved user; money and dates are drawn after the data arrives
  useEffect(() => { setRegion(regionFrom(user)) }, [user])

  const logout = async () => {
    await api.logout()
    await googleSignOut()
    setUser(null)
  }

  const showLock = user && lock?.on && locked

  return (
    <KeyboardAvoidingView style={st.screen} behavior="padding">
      <StatusBar barStyle={look.dark ? 'light-content' : 'dark-content'} />
      {user === undefined || lock === null ? (
        <View style={st.center}><ActivityIndicator size="large" color={theme.accent} /></View>
      ) : user && Number(user.onboardingDone) === 0 ? (
        // a new account sets up its look and first account before anything else (the web's onboarding)
        <SafeAreaProvider><Onboarding user={user} onUser={setUser} onLogout={logout} /></SafeAreaProvider>
      ) : user ? (
        // the lock covers the shell instead of replacing it, so the open page and its data survive a lock.
        // It is a Modal of its own: a sheet that was open (the bell, Add) is a Modal too and would stay above a plain View.
        <>
          <SafeAreaProvider><Shell key={shellKey} user={user} onUser={setUser} lock={lock} onLockChange={setLock} onLogout={logout} onErased={() => setShellKey((k) => k + 1)} onDeleted={logout} /></SafeAreaProvider>
          {showLock && (
            <Modal visible animationType="none" statusBarTranslucent onRequestClose={() => BackHandler.exitApp()}>
              <View style={st.lock}><LockScreen onUnlock={() => setLocked(false)} onLogout={logout} /></View>
            </Modal>
          )}
        </>
      ) : (
        <ScrollView contentContainerStyle={[st.content, st.centred]} keyboardShouldPersistTaps="handled">
          <AuthScreen onSignedIn={setUser} />
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  )
}

const st = createStyles((theme) => ({
  screen: { flex: 1, backgroundColor: theme.bg, paddingTop: StatusBar.currentHeight || 24 },
  center: { flex: 1, justifyContent: 'center' },
  lock: { flex: 1, backgroundColor: theme.bg },
  centred: { flexGrow: 1, justifyContent: 'center' },
  content: { padding: 22, paddingTop: 24, paddingBottom: 48 }
}))
