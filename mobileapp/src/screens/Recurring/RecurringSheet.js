import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { formatAmount, formatDate } from '../../format'
import Sheet from '../../kit/Sheet'
import { accountsText, deleteLines, deleteRequest, doneWord, EVERY, failure, historyPath, isActive, needsYou, payKey, toggleRequest, TYPES, whenText } from '../../recurringLogic'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { runAction } from '../Accounts/runAction'
import { daysUntil } from '../../dashboardLogic'

const HISTORY_SHOWN = 6

function Status({ rule, busy, error, onPay }) {
  const due = formatDate(rule.nextDueDate)
  const account = rule.account?.name || 'its account'
  if (!isActive(rule)) return <Text style={st.note}>Paused. Dates that pass while it is paused are skipped, not added later.</Text>
  if (!needsYou(rule)) {
    const how = rule.entryType === 'auto' ? `It is added on its own from ${account}.` : 'You mark it when it is done.'
    return <Text style={st.note}>{`Next on ${due} (${whenText(rule.nextDueDate).toLowerCase()}). ${how}`}</Text>
  }
  const text = rule.entryType === 'manual'
    ? `Due ${daysUntil(rule.nextDueDate) === 0 ? 'today' : `on ${due}`}. Mark it once it is done and it is added to ${account}.`
    : `It could not be added on ${due}, usually because ${account} was short of money or is inactive. Add it now to see why, or change the account.`
  return (
    <View style={st.amber}>
      <Text style={st.amberText}>{text}</Text>
      {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={onPay} style={({ pressed }) => [st.go, busy && st.off, pressed && st.pressed]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={st.goText}>{doneWord(rule)}</Text>}
      </Pressable>
    </View>
  )
}

// One repeating payment: what it does, what it added, Edit, Pause or Resume, and Delete (which asks first).
export default function RecurringSheet({ rule, onClose, onEdit, onDeleted, pay }) {
  const [confirmId, setConfirmId] = useState('')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState({ key: '', text: '' })
  const [history, setHistory] = useState({ key: '', list: undefined })
  const pressed = useRef(false)
  const id = rule?.publicId
  const confirming = Boolean(id) && confirmId === id
  // a new entry moves the next date while the path stays the same, so the date says when to ask again
  // the words of a refusal belong to one rule in one state (paused or not): once either moves on they are gone
  const stateKey = rule ? `${rule.publicId}|${rule.status}` : ''
  const error = failed.key === stateKey ? failed.text : ''
  const setError = (text) => setFailed({ key: stateKey, text })
  const key = rule ? `${historyPath(rule)}|${rule.nextDueDate}` : ''

  useEffect(() => {
    if (!id) return undefined
    let cancelled = false
    api.request('GET', historyPath(rule))
      .then((res) => { if (!cancelled) setHistory({ key, list: Array.isArray(res) ? res : [] }) })
      .catch(() => { if (!cancelled) setHistory({ key, list: null }) })
    return () => { cancelled = true }
  }, [id, key]) // eslint-disable-line react-hooks/exhaustive-deps
  const list = history.key === key ? history.list : undefined

  const close = () => {
    if (pressed.current) return
    setConfirmId('')
    setError('')
    onClose()
  }
  const run = async (request, then) => {
    if (pressed.current) return
    pressed.current = true
    setBusy(true)
    setError('')
    const result = await runAction(request, true, 'Recurring')
    pressed.current = false
    setBusy(false)
    if (result.ok) then?.()
    else setError(result.message || failure({}, true))
  }

  return (
    <Sheet visible={Boolean(rule)} onClose={close} label="repeating payment" busy={busy}>
      {rule && !confirming && (
        <>
          <Text style={st.name}>{rule.title}</Text>
          <Text style={[st.big, rule.type === 'INCOME' && { color: theme.green }]}>{`${{ INCOME: '+', EXPENSE: '−' }[rule.type] || ''}${formatAmount(Number(rule.amount))}`}</Text>
          <Text style={st.muted}>{[EVERY[rule.frequency], TYPES[rule.type], accountsText(rule), rule.category?.name].filter(Boolean).join(' · ')}</Text>
          {rule.notes ? <Text style={st.muted}>{rule.notes}</Text> : null}

          <View style={st.gap}><Status rule={rule} busy={pay.busyId === payKey(rule)} error={pay.errors[payKey(rule)]} onPay={() => pay.pay(rule)} /></View>

          <Text style={st.h}>Added so far</Text>
          {list === undefined && <View accessibilityLabel="Loading" style={st.loading} />}
          {list === null && <Text style={st.muted}>Could not load the entries.</Text>}
          {Array.isArray(list) && list.length === 0 && <Text style={st.muted}>Nothing added yet.</Text>}
          {Array.isArray(list) && list.slice(0, HISTORY_SHOWN).map((t) => (
            <View key={t.publicId || t.id} style={st.ent}>
              <View style={st.entMain}>
                <Text style={st.entTitle} numberOfLines={1}>{t.title}</Text>
                <Text style={st.entAbout} numberOfLines={1}>{[formatDate(t.date), t.accountId?.name].filter(Boolean).join(' · ')}</Text>
              </View>
              <Text style={st.entAmount}>{formatAmount(Number(t.amount))}</Text>
            </View>
          ))}

          {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
          <View style={st.acts}>
            <Pressable accessibilityRole="button" onPress={() => { setError(''); onEdit() }} style={({ pressed: p }) => [st.btn, st.edit, p && st.pressed]}><Text style={st.editText}>Edit</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => run(toggleRequest(rule))} style={({ pressed: p }) => [st.btn, st.back, p && st.pressed]}>
              {busy ? <ActivityIndicator color={theme.text} /> : <Text style={st.outText}>{isActive(rule) ? 'Pause' : 'Resume'}</Text>}
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => { setError(''); setConfirmId(id) }} style={({ pressed: p }) => [st.btn, st.danger, p && st.pressed]}><Text style={st.dangerText}>Delete</Text></Pressable>
          </View>
        </>
      )}
      {rule && confirming && (
        <>
          <Text style={st.confirmTitle}>{deleteLines(rule).title}</Text>
          <Text style={st.muted}>{deleteLines(rule).text}</Text>
          {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
          <View style={st.acts}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setConfirmId(''); setError('') }} style={({ pressed: p }) => [st.btn, st.back, p && st.pressed]}><Text style={st.outText}>Back</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => run(deleteRequest(rule), () => { setConfirmId(''); onDeleted() })} style={({ pressed: p }) => [st.btn, st.danger, p && st.pressed]}>
              {busy ? <ActivityIndicator color={theme.red} /> : <Text style={st.dangerText}>Delete</Text>}
            </Pressable>
          </View>
        </>
      )}
    </Sheet>
  )
}

const st = createStyles((theme) => ({
  name: { fontSize: 20, fontWeight: '700', color: theme.text },
  big: { fontSize: 28, fontWeight: '700', color: theme.text, marginTop: 6 },
  muted: { fontSize: 14, color: theme.text2, marginTop: 6, lineHeight: 20 },
  gap: { marginTop: 14 },
  note: { fontSize: 14, color: theme.text2, backgroundColor: theme.bg3, borderRadius: 16, padding: 12, lineHeight: 20 },
  amber: { borderRadius: 16, padding: 12, borderWidth: 1, borderColor: theme.amber, backgroundColor: theme.amberBg },
  amberText: { fontSize: 14, color: theme.text, lineHeight: 20 },
  h: { fontSize: 16, fontWeight: '700', color: theme.text, marginTop: 18, marginBottom: 2 },
  loading: { height: 64, borderRadius: 16, backgroundColor: theme.bg3, marginTop: 8 },
  ent: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.border },
  entMain: { flex: 1, minWidth: 0 },
  entTitle: { fontSize: 15, fontWeight: '700', color: theme.text },
  entAbout: { fontSize: 13, color: theme.text3 },
  entAmount: { fontSize: 15, fontWeight: '700', color: theme.text },
  go: { minHeight: 48, marginTop: 10, borderRadius: 999, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  goText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  off: { opacity: 0.45 },
  acts: { flexDirection: 'row', gap: 8, marginTop: 14 },
  btn: { flex: 1, minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  edit: { backgroundColor: theme.accent },
  editText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  back: { borderWidth: 1, borderColor: theme.border },
  outText: { fontSize: 15, fontWeight: '700', color: theme.text },
  danger: { borderWidth: 1, borderColor: theme.red },
  dangerText: { fontSize: 15, fontWeight: '700', color: theme.red },
  confirmTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  error: { fontSize: 14, color: theme.red, marginTop: 10 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
