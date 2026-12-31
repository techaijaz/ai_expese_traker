import { useCallback, useEffect, useState } from 'react'
import { AppState, StyleSheet, View } from 'react-native'
import LockCard from '../../LockCard'
import { api } from '../../session'
import { confirmLogout } from '../../shell/confirmLogout'
import { Button } from '../../ui'
import AppearanceCard from './AppearanceCard'
import DangerCard from './DangerCard'
import DataCard from './DataCard'
import MetricsCard from './MetricsCard'
import ProfileCard from './ProfileCard'
import RegionCard from './RegionCard'
import SmsAccessCard from './SmsAccessCard'

// The web's Settings, card by card in the web's order, plus the two phone-only cards (SMS access, App lock).
// Phase 2 adds Categories and People.
export default function Settings({ user, onUser, lock, onLockChange, onLogout, onErased, onDeleted, focus, onScrollTo }) {
  const [leaving, setLeaving] = useState(false)
  const [appearanceY, setAppearanceY] = useState(null)

  // the avatar menu's "Theme and colour" lands on that card
  useEffect(() => {
    if (focus === 'appearance' && appearanceY !== null) onScrollTo?.(appearanceY)
  }, [focus, appearanceY, onScrollTo])

  // The saved sign-in can be old (another device changed the profile): read it again and keep what the phone has if that fails.
  const refresh = useCallback(async () => {
    try {
      const before = api.writes()
      const fresh = await api.request('GET', '/users/self-identification')
      if (api.writes() !== before) return // the person saved something while this was loading; the answer is already old
      const merged = await api.updateUser(fresh)
      if (merged) onUser(merged)
    } catch {
      // offline or signed out: the cards show the saved user
    }
  }, [onUser])

  useEffect(() => {
    refresh()
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh())
    return () => sub.remove()
  }, [refresh])

  return (
    <View style={st.page}>
      <ProfileCard user={user} onUser={onUser} />
      <View onLayout={(e) => setAppearanceY(e.nativeEvent.layout.y)}><AppearanceCard user={user} onUser={onUser} /></View>
      <RegionCard user={user} onUser={onUser} />
      <MetricsCard user={user} />
      <SmsAccessCard />
      <LockCard settings={lock} onChange={onLockChange} />
      <DataCard />
      <DangerCard user={user} onUser={onUser} onErased={onErased} onDeleted={onDeleted} />
      <Button title="Log out" busy={leaving} onPress={() => confirmLogout(async () => { setLeaving(true); await onLogout() })} />
    </View>
  )
}

const st = StyleSheet.create({ page: { gap: 16 } })
