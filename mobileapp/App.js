import { useEffect, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StatusBar, StyleSheet, View } from 'react-native'
import AuthScreen from './src/AuthScreen'
import { googleSignOut } from './src/google'
import HomeScreen from './src/HomeScreen'
import { api } from './src/session'
import { colors } from './src/ui'

export default function App() {
  const [user, setUser] = useState(undefined) // undefined = still reading the saved sign-in

  useEffect(() => {
    api.onSignedOut(() => setUser(null))
    api.restore().then(setUser, () => setUser(null))
  }, [])

  const logout = async () => {
    await api.logout()
    await googleSignOut()
    setUser(null)
  }

  return (
    <KeyboardAvoidingView style={st.screen} behavior="padding">
      <StatusBar barStyle="dark-content" />
      {user === undefined ? (
        <View style={st.center}><ActivityIndicator size="large" color={colors.brand} /></View>
      ) : (
        <ScrollView contentContainerStyle={[st.content, !user && st.centred]} keyboardShouldPersistTaps="handled">
          {user ? <HomeScreen user={user} onLogout={logout} /> : <AuthScreen onSignedIn={setUser} />}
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
