import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, DeviceEventEmitter, Pressable, Text, View } from 'react-native'
import { actionsFor, patchRequest, pausedNote, summariseAccounts, withPublicIds } from '../../accountsLogic'
import { ENTRY_SAVED } from '../../entryLogic'
import { lockPaused } from '../../lock'
import { formatAmount } from '../../format'
import { Icon } from '../../kit'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import AccountCard from './AccountCard'
import AccountDetail from './AccountDetail'
import AccountForm from './AccountForm'
import ActionSheet from './ActionSheet'
import { runAction, toast } from './runAction'
import { Actions } from './Soon'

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
    const app = AppState.addEventListener('change', (state) => state === 'active' && !lockPaused() && load())
    const saved = DeviceEventEmitter.addListener(ENTRY_SAVED, load)
    return () => { app.remove(); saved.remove() }
  }, [load])
  const drop = (id) => setAccounts((c) => (Array.isArray(c) ? c.filter((a) => a.publicId !== id) : c)) // in case the refresh after a delete fails
  return { accounts, drop, retry: () => { setAccounts(undefined); load() } }
}

// The card with its buttons joined under it inside one border, like the web
function AccountBox({ account, busy, notice, onOpen, onAct }) {
  const a = actionsFor(account)
  const active = Number(account.isActive ?? 1) === 1
  const go = (kind) => () => onAct(kind, account)
  const items = active
    ? [{ label: a.label, accent: true, onPress: go(a.kind) }, { label: a.fixLabel, onPress: go('balance') }, ...(a.canRemove ? [{ label: 'Edit', onPress: go('edit') }] : [])]
    : [...(a.canRemove ? [{ label: 'Set active', accent: true, onPress: go('activate') }] : []), { label: 'Edit', onPress: go('edit') }, ...(a.canRemove ? [{ label: 'Delete', danger: true, onPress: go('delete') }] : [])]
  return (
    <View style={st.box}>
      <AccountCard account={account} onPress={onOpen} />
      <Actions items={items} busy={busy} onMore={active ? go('menu') : undefined} />
      {notice ? <View style={st.notice}><Text accessibilityRole="alert" style={st.noticeText}>{notice}</Text></View> : null}
    </View>
  )
}

export default function Accounts() {
  const { accounts, drop, retry } = useAccounts()
  const [open, setOpen] = useState(null)
  const [act, setAct] = useState(null) // { kind, account }: the sheet that is open
  const [form, setForm] = useState(null) // { account }: the Add / Edit form; account is null for Add
  const [busyId, setBusyId] = useState(null)
  const [notice, setNotice] = useState(null) // { id, message }: shown on the card it belongs to
  const guard = useRef(false)
  const sum = summariseAccounts(accounts)
  const [showInactive, setShowInactive] = useState(false)
  const current = open && accounts?.find((a) => a.publicId === open) // follows refreshed numbers

  // default, inactive and active are one request each, with a spinner on the card's buttons and a message after
  const NOTE_WAIT_MS = 4000 // the count is only a note: a slow answer must never hold the account's buttons
  const flag = async (account, body, done, activating) => {
    if (guard.current) return
    guard.current = true
    setBusyId(account.publicId)
    setNotice(null)
    // the server pauses an account's repeating payments when it goes off and never resumes them: say how many
    const note = activating === undefined ? '' : pausedNote(await Promise.race([api.request('GET', '/recurring').catch(() => null), new Promise((done) => setTimeout(done, NOTE_WAIT_MS, null))]), account, activating)
    const result = await runAction(patchRequest(account, body), true)
    guard.current = false
    setBusyId(null)
    if (result.ok) toast(done + note)
    else setNotice({ id: account.publicId, message: result.message })
  }

  const onAct = (kind, account) => {
    setNotice(null)
    if (kind === 'default' || kind === 'inactive' || kind === 'activate') setAct(null) // the menu closes; the card shows the spinner
    if (kind === 'default') return flag(account, { isDefault: 1 }, `${account.name} is now your default account`)
    if (kind === 'inactive') return flag(account, { isActive: 0 }, `${account.name} is now inactive`, false)
    if (kind === 'activate') return flag(account, { isActive: 1 }, `${account.name} is now active`, true)
    if (kind === 'edit') { setAct(null); return setForm({ account }) }
    if (kind === 'details') { setAct(null); return setOpen(account.publicId) }
    setAct({ kind, account })
  }

  const afterSheet = () => {
    if (act?.kind === 'delete') drop(act.account.publicId)
    setAct(null)
  }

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
      {Array.isArray(accounts) && (
        <View style={st.summary}>
          <View style={st.sumHead}><Text style={st.sumTitle}>Your money</Text><Pressable accessibilityRole="button" accessibilityLabel="Add account" onPress={() => { setNotice(null); setForm({ account: null }) }} style={({ pressed }) => [st.add, pressed && st.pressed]}><Icon name="Plus" size={18} color="#fff" strokeWidth={3} /><Text style={st.addText}>Add</Text></Pressable></View>
          <View style={st.tiles}>
            <View style={st.tile}><Text style={st.tileLabel}>You have</Text><Text style={[st.tileValue, { color: theme.green }]} numberOfLines={1} adjustsFontSizeToFit>{formatAmount(sum.net + sum.dues, 0)}</Text></View>
            <View style={st.tile}><Text style={st.tileLabel}>Card dues</Text><Text style={[st.tileValue, sum.dues > 0 && { color: theme.red }]} numberOfLines={1} adjustsFontSizeToFit>{formatAmount(sum.dues, 0)}</Text></View>
          </View>
          {accounts.length === 0 ? <Text style={st.text}>You have no accounts yet. Tap Add to create one.</Text> : null}
        </View>
      )}
      {sum.sections.map((s) => (
        <View key={s.type} style={st.section}>
          <View style={st.sectionHead}><Text style={st.sectionTitle}>{s.heading}</Text><Text style={st.sectionTitle}>{formatAmount(s.total)}</Text></View>
          {s.list.map((a) => <AccountBox key={a.publicId} account={a} busy={busyId === a.publicId} notice={notice?.id === a.publicId ? notice.message : ''} onOpen={() => setOpen(a.publicId)} onAct={onAct} />)}
        </View>
      ))}
      {sum.inactive.length > 0 && (
        <View style={st.section}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showInactive }} onPress={() => setShowInactive(!showInactive)} style={({ pressed }) => [st.sectionHead, pressed && st.pressed]}>
            <Text style={st.inactiveTitle}>{`Inactive (${sum.inactive.length}) · ${formatAmount(sum.inactiveTotal)}`}</Text>
          </Pressable>
          {showInactive && sum.inactive.map((a) => <AccountBox key={a.publicId} account={a} busy={busyId === a.publicId} notice={notice?.id === a.publicId ? notice.message : ''} onOpen={() => setOpen(a.publicId)} onAct={onAct} />)}
        </View>
      )}
      <AccountForm open={Boolean(form)} account={form?.account} onClose={() => setForm(null)} onDone={() => setForm(null)} />
      <AccountDetail account={current || null} onClose={() => setOpen(null)} onAct={onAct} busy={busyId === open} notice={notice?.id === open ? notice.message : ''} />
      {act && (
        <ActionSheet key={`${act.kind}-${act.account.publicId}`} act={act} accounts={accounts || []} onClose={() => setAct(null)} onPick={(kind) => onAct(kind, act.account)} onDone={afterSheet} />
      )}
    </View>
  )
}

const st = createStyles((theme) => ({
  page: { gap: 14 },
  notice: { borderTopWidth: 1, borderTopColor: theme.border, paddingHorizontal: 14, paddingVertical: 10 },
  noticeText: { fontSize: 13, color: theme.red, lineHeight: 19 },
  summary: { backgroundColor: theme.bg2, borderRadius: 20, borderWidth: 1, borderColor: theme.border, padding: 14, gap: 10 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: theme.accent },
  addText: { fontSize: 14, fontWeight: '700', color: '#fff' },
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
