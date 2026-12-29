import { useCallback, useEffect, useState } from 'react'
import { AppState, DeviceEventEmitter, Pressable, Text, View } from 'react-native'
import { actionsFor, summariseAccounts, withPublicIds } from '../../accountsLogic'
import { formatAmount } from '../../format'
import { ENTRY_SAVED } from '../../entryLogic'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import AccountCard from './AccountCard'
import AccountDetail from './AccountDetail'
import { Actions, SoonButton } from './Soon'

// accounts: undefined while loading, null when the request failed
function useAccounts() {
  const [accounts, setAccounts] = useState(undefined)
  const load = useCallback(async () => {
    try {
      const res = await api.request('GET', '/accounts')
      setAccounts(withPublicIds(res).filter((a) => !a.isDeleted))
    } catch {
      setAccounts((c) => (c === undefined ? null : c)) // a failed refresh keeps what is on screen
    }
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])
  useEffect(() => {
    const app = AppState.addEventListener('change', (state) => state === 'active' && load())
    const saved = DeviceEventEmitter.addListener(ENTRY_SAVED, load)
    return () => { app.remove(); saved.remove() }
  }, [load])
  return { accounts, retry: () => { setAccounts(undefined); load() } }
}

// The card with its buttons joined under it inside one border, like the web
function AccountBox({ account, onOpen }) {
  const a = actionsFor(account)
  const active = Number(account.isActive ?? 1) === 1
  const labels = active ? [[a.label, true], [a.fixLabel], ...(a.canRemove ? [['Edit']] : [])] : [...(a.canRemove ? [['Set active', true]] : []), ['Edit'], ...(a.canRemove ? [['Delete']] : [])]
  return (
    <View style={st.box}>
      <AccountCard account={account} onPress={onOpen} />
      <Actions labels={labels} />
    </View>
  )
}

export default function Accounts() {
  const { accounts, retry } = useAccounts()
  const [open, setOpen] = useState(null)
  const sum = summariseAccounts(accounts)
  const [showInactive, setShowInactive] = useState(false)
  const current = open && accounts?.find((a) => a.publicId === open) // follows refreshed numbers
  return (
    <View style={st.page}>
      {accounts === undefined && <View accessibilityLabel="Loading" style={st.loading} />}
      {accounts === null && (
        <View>
          <Text style={st.title}>Could not load accounts</Text>
          <Text style={st.text}>Check your connection and try again.</Text>
          <Pressable accessibilityRole="button" onPress={retry} style={({ pressed }) => [st.button, pressed && st.pressed]}><Text style={st.buttonText}>Try again</Text></Pressable>
        </View>
      )}
      {Array.isArray(accounts) && accounts.length === 0 && <Text style={st.text}>You have no accounts yet. Add one on the web app.</Text>}
      {Array.isArray(accounts) && accounts.length > 0 && (
        <View style={st.summary}>
          <View style={st.sumHead}><Text style={st.sumTitle}>Your money</Text><SoonButton pill label="Add" /></View>
          <View style={st.tiles}>
            <View style={st.tile}><Text style={st.tileLabel}>You have</Text><Text style={[st.tileValue, { color: theme.green }]} numberOfLines={1} adjustsFontSizeToFit>{formatAmount(sum.net + sum.dues, 0)}</Text></View>
            <View style={st.tile}><Text style={st.tileLabel}>Card dues</Text><Text style={[st.tileValue, sum.dues > 0 && { color: theme.red }]} numberOfLines={1} adjustsFontSizeToFit>{formatAmount(sum.dues, 0)}</Text></View>
          </View>
        </View>
      )}
      {sum.sections.map((s) => (
        <View key={s.type} style={st.section}>
          <View style={st.sectionHead}><Text style={st.sectionTitle}>{s.heading}</Text><Text style={st.sectionTitle}>{formatAmount(s.total)}</Text></View>
          {s.list.map((a) => <AccountBox key={a.publicId} account={a} onOpen={() => setOpen(a.publicId)} />)}
        </View>
      ))}
      {sum.inactive.length > 0 && (
        <View style={st.section}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showInactive }} onPress={() => setShowInactive(!showInactive)} style={({ pressed }) => [st.sectionHead, pressed && st.pressed]}>
            <Text style={st.inactiveTitle}>{`Inactive (${sum.inactive.length}) · ${formatAmount(sum.inactiveTotal)}`}</Text>
          </Pressable>
          {showInactive && sum.inactive.map((a) => <AccountBox key={a.publicId} account={a} onOpen={() => setOpen(a.publicId)} />)}
        </View>
      )}
      <AccountDetail account={current || null} onClose={() => setOpen(null)} />
    </View>
  )
}

const st = createStyles((theme) => ({
  page: { gap: 14 },
  summary: { backgroundColor: theme.bg2, borderRadius: 20, borderWidth: 1, borderColor: theme.border, padding: 14, gap: 10 },
  sumHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sumTitle: { fontSize: 20, fontWeight: '700', color: theme.text },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, backgroundColor: theme.bg3, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 9 },
  tileLabel: { fontSize: 12, color: theme.text3 },
  tileValue: { fontSize: 18, fontWeight: '700', color: theme.text },
  section: { gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, minHeight: 28, alignItems: 'center' },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: theme.text },
  inactiveTitle: { fontSize: 15, fontWeight: '700', color: theme.text2 },
  box: { borderRadius: 20, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2, overflow: 'hidden' },
  loading: { height: 240, borderRadius: 16, backgroundColor: theme.bg3 },
  title: { fontSize: 18, fontWeight: '700', color: theme.text },
  text: { fontSize: 14, color: theme.text3, marginTop: 2 },
  button: { alignSelf: 'flex-start', marginTop: 12, borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  buttonText: { fontSize: 14, fontWeight: '700', color: theme.text },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
