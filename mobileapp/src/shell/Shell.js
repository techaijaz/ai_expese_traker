import { useEffect, useRef, useState } from 'react'
import { BackHandler, ScrollView, View } from 'react-native'
import AddEntry from '../screens/AddEntry'
import Accounts from '../screens/Accounts'
import Budget from '../screens/Budget'
import Loans from '../screens/Loans'
import Recurring from '../screens/Recurring'
import Dashboard from '../screens/Dashboard'
import Settings from '../screens/Settings'
import NotificationsSheet from '../screens/Notifications'
import useNotifications from '../screens/Notifications/useNotifications'
import Transactions from '../screens/Transactions'
import Soon from '../screens/Soon'
import { createStyles } from '../theme'
import BottomBar from './BottomBar'
import MorePanel from './MorePanel'
import AvatarMenu from './AvatarMenu'
import { confirmLogout } from './confirmLogout'
import { canOpen, NAV } from './nav'
import TopBar from './TopBar'

// Add a page: one entry in nav.js and one screen here.
const SCREENS = { dashboard: Dashboard, transactions: Transactions, accounts: Accounts, budget: Budget, recurring: Recurring, loans: Loans, settings: Settings }

export default function Shell({ user, onUser, lock, onLockChange, onLogout, onErased, onDeleted }) {
  const [key, setKey] = useState('dashboard')
  const [moreOpen, setMoreOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [bellOpen, setBellOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [focus, setFocus] = useState(null) // a card of the page to scroll to (Settings > Appearance)
  const scroller = useRef(null)
  const bell = useNotifications()
  const page = NAV.find((i) => i.key === key)

  const go = (next, card = null) => { if (canOpen(next)) { setKey(next); setFocus(card); setMoreOpen(false) } }

  // Back goes to the Dashboard first, then leaves the app. An open More panel closes itself.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (key === 'dashboard') return false
      setKey('dashboard')
      return true
    })
    return () => sub.remove()
  }, [key])

  const Screen = SCREENS[key]
  return (
    <View style={st.shell}>
      <TopBar page={page} user={user} unread={bell.unread} onBell={() => setBellOpen(true)} onAvatar={() => setMenuOpen(true)} />
      <ScrollView key={key} ref={scroller} contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
        {Screen ? <Screen onGo={go} focus={focus} onScrollTo={(y) => scroller.current?.scrollTo({ y, animated: true })} user={user} onUser={onUser} lock={lock} onLockChange={onLockChange} onLogout={onLogout} onErased={onErased} onDeleted={onDeleted} /> : <Soon label={page.label} />}
      </ScrollView>
      <BottomBar page={key} onGo={go} onMore={() => setMoreOpen(true)} onAdd={() => setAdding(true)} />
      <AddEntry visible={adding} onClose={() => setAdding(false)} onSaved={() => setAdding(false)} />
      <NotificationsSheet visible={bellOpen} onClose={() => setBellOpen(false)} data={bell} onGo={(next) => { setBellOpen(false); go(next) }} />
      <AvatarMenu visible={menuOpen} user={user} onClose={() => setMenuOpen(false)} onPick={(item) => { setMenuOpen(false); if (item.page) go(item.page, item.focus); else confirmLogout(onLogout) }} />
      <MorePanel open={moreOpen} user={user} page={key} onGo={go} onClose={() => setMoreOpen(false)} onLogout={onLogout} />
    </View>
  )
}

const st = createStyles((theme) => ({
  shell: { flex: 1, backgroundColor: theme.bg },
  body: { padding: 16, paddingBottom: 32 }
}))
