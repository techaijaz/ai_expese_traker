import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, DeviceEventEmitter, Pressable, Text, View } from 'react-native'
import { ENTRY_SAVED, withTimeout } from '../../entryLogic'
import { Icon } from '../../kit'
import Sheet from '../../kit/Sheet'
import { ago, bodyOf, canClear, clearReadRequest, isWaiting, lookOf, readAllRequest, readRequest, removeRequest, runList, settleSms } from '../../notifyLogic'
import { api } from '../../session'
import { createStyles, theme, tones } from '../../theme'
import NotifySmsCard from './NotifySmsCard'

const send = (request) => withTimeout(api.request(request.method, request.path, request.body))

// The bell: notifications, and a card for each bank SMS to add as an entry or ignore. One request runs at a time.
export default function NotificationsSheet({ visible, onClose, data, onGo }) {
  const { list, unread, error, load } = data
  const busyRef = useRef(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('') // a tick, X, Mark all or Clear read that failed
  const [cardProblems, setCardProblems] = useState({}) // an Add or Ignore that failed, shown inside its own card
  const [grouped, setGrouped] = useState(null) // category lists, asked for once for all cards

  const waitingCards = (list ?? []).some((n) => n.sms?.status === 'PENDING')
  useEffect(() => {
    if (!visible) return
    load() // an SMS may have arrived since the page loaded
  }, [visible, load])
  useEffect(() => {
    if (!visible || grouped || !waitingCards) return
    api.request('GET', '/categories').then((res) => setGrouped(res?.grouped ?? {})).catch(() => {}) // the category is optional
  }, [visible, grouped, waitingCards])

  const close = () => { setProblem(''); setCardProblems({}); onClose() }

  const exclusive = async (work) => {
    if (busyRef.current) return // a second tap while one runs
    busyRef.current = true
    setBusy(true)
    try { await work() } finally { busyRef.current = false; setBusy(false) }
  }
  const listAction = (request) => exclusive(async () => {
    setProblem('')
    const result = await runList({ request, send, reload: load })
    if (!result.ok) setProblem(result.message)
  })
  const settle = (notification, kind, categoryId) => exclusive(async () => {
    setCardProblems((p) => ({ ...p, [notification.publicId]: '' }))
    const result = await settleSms({ kind, sms: notification.sms, notificationId: notification.publicId, categoryId, send, emit: () => DeviceEventEmitter.emit(ENTRY_SAVED), reload: load })
    if (!result.ok) setCardProblems((p) => ({ ...p, [notification.publicId]: result.message }))
  })

  const rows = list ?? []
  const failedToLoad = Boolean(error) && rows.length === 0
  return (
    <Sheet visible={visible} onClose={close} label="notifications" busy={busy}>
      <View style={st.head}>
        <Text style={st.title}>Notifications</Text>
        {busy ? <ActivityIndicator size="small" color={theme.accent} /> : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Close notifications" onPress={close} style={st.close}><Icon name="X" size={18} color={theme.text2} /></Pressable>
      </View>

      {unread > 0 || canClear(rows) ? (
        <View style={st.tools}>
          {unread > 0 ? <Pill label="Mark all as read" icon="Check" disabled={busy} onPress={() => listAction(readAllRequest())} /> : null}
          {canClear(rows) ? <Pill label="Clear read" icon="Trash2" disabled={busy} onPress={() => listAction(clearReadRequest())} /> : null}
        </View>
      ) : null}

      {problem ? (
        <View accessibilityRole="alert" style={st.problem}>
          <Text style={st.problemText}>{problem}</Text>
          <Pressable accessibilityRole="button" onPress={() => setProblem('')}><Text style={st.dismiss}>Dismiss</Text></Pressable>
        </View>
      ) : null}

      {list === undefined && !error ? (
        <View style={st.center}><ActivityIndicator color={theme.accent} /></View>
      ) : failedToLoad ? (
        <View accessibilityRole="alert" style={st.center}>
          <Text style={st.centerTitle}>Could not load notifications</Text>
          <Text style={st.centerText}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={load} style={st.primary}><Text style={st.primaryText}>Try again</Text></Pressable>
        </View>
      ) : rows.length === 0 ? (
        <View style={st.center}>
          <Icon name="Bell" size={30} color={theme.text3} />
          <Text style={st.centerTitle}>You’re all caught up</Text>
          <Text style={st.centerText}>New alerts will show here.</Text>
        </View>
      ) : (
        rows.map((n) => (n.sms ? (
          <NotifySmsCard key={n.publicId} notification={n} grouped={grouped} busy={busy} problem={cardProblems[n.publicId]} onSettle={(kind, categoryId) => settle(n, kind, categoryId)} onAccounts={() => { close(); onGo('accounts') }} onRemove={() => listAction(removeRequest(n.publicId))} />
        ) : (
          <Note key={n.publicId} notification={n} busy={busy} onRead={() => listAction(readRequest(n.publicId))} onRemove={() => listAction(removeRequest(n.publicId))} />
        )))
      )}
    </Sheet>
  )
}

function Pill({ label, icon, onPress, disabled }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[st.pill, disabled && st.dim]}>
      <Icon name={icon} size={14} color={theme.text} />
      <Text style={st.pillText}>{label}</Text>
    </Pressable>
  )
}

function Note({ notification, busy, onRead, onRemove }) {
  const look = lookOf(notification.type)
  const tone = tones[look.tone]
  const body = bodyOf(notification)
  return (
    <View style={[st.note, !notification.isRead && st.unread]}>
      <View style={[st.mark, { backgroundColor: tone.bg }]}><Icon name={look.icon} size={18} color={tone.fg} /></View>
      <View style={st.noteMain}>
        <Text style={st.noteTitle}>{notification.title}</Text>
        {body ? <Text style={st.noteBody} numberOfLines={3}>{body}</Text> : null}
        <Text style={st.when}>{ago(notification.createdAt)}</Text>
      </View>
      <View style={st.noteActions}>
        {!notification.isRead && notification.type !== 'ACTION' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Mark ${notification.title} as read`} disabled={busy} onPress={onRead} style={[st.small, busy && st.dim]}><Icon name="Check" size={17} color={theme.accent} /></Pressable>
        ) : null}
        {!isWaiting(notification) ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${notification.title}`} disabled={busy} onPress={onRemove} style={[st.small, busy && st.dim]}><Icon name="X" size={17} color={theme.text3} /></Pressable>
        ) : null}
      </View>
    </View>
  )
}

const st = createStyles((theme) => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  title: { flex: 1, fontSize: 18, fontWeight: '800', color: theme.text },
  close: { width: 40, height: 40, borderRadius: 14, backgroundColor: theme.bg3, alignItems: 'center', justifyContent: 'center' },
  tools: { flexDirection: 'row', gap: 8, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: theme.border },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg3 },
  pillText: { fontSize: 13, fontWeight: '600', color: theme.text },
  dim: { opacity: 0.45 },
  problem: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, backgroundColor: theme.redBg, borderRadius: 12, padding: 12, marginTop: 10 },
  problemText: { flex: 1, color: theme.red, fontSize: 13 },
  dismiss: { color: theme.red, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
  center: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 12, gap: 6 },
  centerTitle: { fontSize: 15, fontWeight: '700', color: theme.text, marginTop: 6 },
  centerText: { fontSize: 13, color: theme.text3, textAlign: 'center' },
  primary: { marginTop: 12, height: 44, paddingHorizontal: 22, borderRadius: 14, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#fff', fontWeight: '700' },
  note: { flexDirection: 'row', gap: 11, paddingVertical: 13, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: theme.border },
  unread: { backgroundColor: theme.bg3 },
  mark: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  noteMain: { flex: 1, minWidth: 0 },
  noteTitle: { fontSize: 14, fontWeight: '700', color: theme.text },
  noteBody: { fontSize: 12.5, color: theme.text2, marginTop: 2, lineHeight: 18 },
  when: { fontSize: 11.5, color: theme.text3, marginTop: 4 },
  noteActions: { flexDirection: 'row', alignItems: 'flex-start' },
  small: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }
}))
