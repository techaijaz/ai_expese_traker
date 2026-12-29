import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, DeviceEventEmitter, Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { accountEntryView, actionsFor, entriesPath, nameOf } from '../../accountsLogic'
import { ENTRY_SAVED } from '../../entryLogic'
import { formatAmount } from '../../format'
import { Icon, Pill, Row } from '../../kit'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { appendRows, groupByDay, readEntry } from '../../transactionsLogic'
import AddEntry from '../AddEntry'
import DetailSheet from '../Transactions/DetailSheet'
import AccountCard from './AccountCard'
import { ActionButton } from './Soon'

// The entries of one account, 20 at a time, newest first. rows: undefined loading, null failed.
function useEntries(id) {
  const [s, setS] = useState({ rows: undefined, page: 1, pages: 1, more: false, moreFailed: false })
  const gen = useRef(0)
  const load = useCallback(async (page, replace) => {
    const mine = ++gen.current
    try {
      const res = await api.request('GET', entriesPath(id, page))
      if (mine !== gen.current) return
      const rows = res?.transactions || []
      setS((c) => ({ rows: replace ? appendRows([], rows) : appendRows(c.rows || [], rows), page, pages: res?.pagination?.pages || 1, more: false, moreFailed: false }))
    } catch {
      if (mine !== gen.current) return
      setS((c) => (c.rows === undefined ? { ...c, rows: null } : { ...c, more: false, moreFailed: true }))
    }
  }, [id])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(1, true) }, [load])
  // a transfer or a correction made from here, or a delete, changes this list
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(ENTRY_SAVED, () => load(1, true))
    return () => sub.remove()
  }, [load])
  const loadMore = () => { if (!s.more && s.page < s.pages) { setS((c) => ({ ...c, more: true, moreFailed: false })); load(s.page + 1, false) } }
  const retry = () => { setS({ rows: undefined, page: 1, pages: 1, more: false, moreFailed: false }); load(1, true) }
  // a deleted row goes at once; the fresh list follows and may fail without the row coming back
  const remove = (rowId) => setS((c) => (Array.isArray(c.rows) ? { ...c, rows: c.rows.filter((r) => (r.publicId || r.id) !== rowId) } : c))
  return { ...s, loadMore, retry, remove, reload: () => load(1, true), hasMore: s.page < s.pages }
}

function Body({ account, onClose, onAct, busy, notice }) {
  const { top, bottom } = useSafeAreaInsets()
  const id = account.publicId
  const actions = actionsFor(account)
  const data = useEntries(id)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null)
  const days = useMemo(() => (Array.isArray(data.rows) ? groupByDay(data.rows, data.hasMore) : []), [data.rows, data.hasMore])
  return (
    <View style={[st.root, { paddingTop: top }]}>
      <View style={st.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onClose} style={({ pressed }) => [st.back, pressed && st.pressed]}><Icon name="ChevronLeft" size={20} color={theme.text} /></Pressable>
        <Text style={st.title} numberOfLines={1}>{nameOf(account)}</Text>
      </View>
      <ScrollView contentContainerStyle={[st.body, { paddingBottom: 24 + bottom }]}>
        <AccountCard account={account} />
        <Text style={st.section}>Entries</Text>
        {data.rows === undefined && <View accessibilityLabel="Loading" style={st.loading} />}
        {data.rows === null && (
          <View style={st.message}>
            <Text style={st.messageText}>Could not load the entries.</Text>
            <Pressable accessibilityRole="button" onPress={data.retry} style={({ pressed }) => [st.button, pressed && st.pressed]}><Text style={st.buttonText}>Try again</Text></Pressable>
          </View>
        )}
        {Array.isArray(data.rows) && data.rows.length === 0 && <Text style={st.messageText}>No entries on this account yet.</Text>}
        {days.map((day) => (
          <View key={day.key}>
            <Text style={st.dayName}>{day.label}</Text>
            {day.rows.map((txn, i) => {
              const e = accountEntryView(txn, id, readEntry(txn))
              return (
                <Row key={txn.publicId || txn.id} first={i === 0} mark={e.icon} tone={e.tone === 'in' ? 'in' : 'soon'} title={e.title} onPress={() => setSelected(txn)}
                  right={<Text style={[st.amount, e.tone === 'in' && { color: theme.green }, e.tone === 'transfer' && { color: theme.text2 }]}>{`${e.sign}${formatAmount(txn.amount)}`}</Text>}>
                  <View style={st.aboutRow}>
                    <Text style={st.about} numberOfLines={1}>{e.about}</Text>
                    {e.pending && <Pill tone="warn">Pending</Pill>}
                  </View>
                </Row>
              )
            })}
          </View>
        ))}
        {data.hasMore && (
          <Pressable accessibilityRole="button" disabled={data.more} onPress={data.loadMore} style={({ pressed }) => [st.button, st.moreBtn, pressed && st.pressed]}>
            {data.more ? <ActivityIndicator color={theme.text} /> : <Text style={st.buttonText}>{data.moreFailed ? 'Could not load more. Try again' : 'Load older'}</Text>}
          </Pressable>
        )}
      </ScrollView>
      {notice ? <Text accessibilityRole="alert" style={st.noticeText}>{notice}</Text> : null}
      <View style={[st.foot, { paddingBottom: 12 + bottom }]}>
        {Number(account.isActive ?? 1) === 1 ? (
          <>
            <ActionButton pill grow accent disabled={busy} label={actions.label} onPress={() => onAct(actions.kind, account)} />
            <ActionButton pill grow disabled={busy} label={actions.fixLabel} onPress={() => onAct('balance', account)} />
          </>
        ) : actions.canRemove ? <ActionButton pill grow accent disabled={busy} label="Set active" onPress={() => onAct('activate', account)} /> : null}
      </View>
      <AddEntry visible={Boolean(editing)} entry={editing} onClose={() => setEditing(null)} onSaved={() => setEditing(null)} />
      <DetailSheet txn={selected} onClose={() => setSelected(null)} onEdit={(txn) => { setSelected(null); setEditing(txn) }} onDeleted={() => { data.remove(selected.publicId || selected.id); setSelected(null); DeviceEventEmitter.emit(ENTRY_SAVED) }} />
    </View>
  )
}

export default function AccountDetail({ account, onClose, onAct, busy, notice }) {
  if (!account) return null
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaProvider><Body account={account} onClose={onClose} onAct={onAct} busy={busy} notice={notice} /></SafeAreaProvider>
    </Modal>
  )
}

const st = createStyles((theme) => ({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.bg3, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 22, fontWeight: '700', color: theme.text },
  body: { paddingHorizontal: 16 },
  noticeText: { fontSize: 13, color: theme.red, lineHeight: 19, paddingHorizontal: 16, paddingTop: 8, backgroundColor: theme.bg2 },
  foot: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.bg2 },
  section: { fontSize: 18, fontWeight: '700', color: theme.text, marginTop: 20, marginBottom: 4 },
  dayName: { fontSize: 13, fontWeight: '700', color: theme.text2, paddingTop: 12, paddingBottom: 2 },
  amount: { fontSize: 16, fontWeight: '700', color: theme.text },
  aboutRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  about: { flexShrink: 1, fontSize: 13, color: theme.text3 },
  loading: { height: 200, borderRadius: 16, backgroundColor: theme.bg3, marginTop: 8 },
  message: { paddingVertical: 12 },
  messageText: { fontSize: 14, color: theme.text3, marginTop: 8 },
  button: { alignSelf: 'flex-start', marginTop: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  buttonText: { fontSize: 14, fontWeight: '700', color: theme.text },
  moreBtn: { alignSelf: 'center', minWidth: 160, alignItems: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
