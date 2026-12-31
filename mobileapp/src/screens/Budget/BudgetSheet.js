import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { deleteLines, deleteRequest, emptyEntries, entriesPath, failure, RECENT_SHOWN } from '../../budgetLogic'
import { formatAmount, formatDate } from '../../format'
import Sheet from '../../kit/Sheet'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { runAction } from '../Accounts/runAction'
import Meter from './Meter'

// One budget: what it spent, the month's recent entries, Edit and Delete. Deleting asks first.
export default function BudgetSheet({ view, row, month, onClose, onEdit, onSeeAll, onDeleted }) {
  // the budget whose delete is being confirmed: when the sheet closes by itself (the row vanished), nothing sticks to the next one
  const [confirmId, setConfirmId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [entries, setEntries] = useState({ path: '', list: undefined })
  const pressed = useRef(false)
  const id = row?.id
  const confirming = Boolean(id) && confirmId === id
  // a budget has the same id in every month, so the entries are kept by what was asked: its path
  const path = row ? entriesPath(row, month) : ''

  // the entries of this budget in this month; the spent figure moves whenever one does, so it says when to ask again
  useEffect(() => {
    if (!id) return undefined
    let cancelled = false
    api.request('GET', path)
      .then((res) => { if (!cancelled) setEntries({ path, list: (res?.transactions || []).slice(0, RECENT_SHOWN) }) })
      .catch(() => { if (!cancelled) setEntries({ path, list: null }) })
    return () => { cancelled = true }
  }, [id, path, row?.spentAmount])
  const list = entries.path === path ? entries.list : undefined

  const close = () => {
    if (pressed.current) return
    setConfirmId('')
    setError('')
    onClose()
  }
  const remove = async () => {
    if (pressed.current) return
    pressed.current = true
    setBusy(true)
    setError('')
    const result = await runAction(deleteRequest(row), true, 'Budget')
    pressed.current = false
    setBusy(false)
    if (result.ok) { setConfirmId(''); onDeleted() } else setError(result.message || failure({}))
  }

  const lines = row && deleteLines(row, formatAmount)
  return (
    <Sheet visible={Boolean(row)} onClose={close} label="budget" busy={busy}>
      {row && !confirming && (
        <>
          <Text style={st.name}>{view.name}</Text>
          <Text style={st.big}>{formatAmount(row.spentAmount)} <Text style={st.of}>{`spent of ${formatAmount(row.budgetAmount)}`}</Text></Text>
          <Meter percent={view.meter} tone={view.tone} height={8} />
          <View style={st.pct}>
            <Text style={[st.left, view.over && { color: theme.red }]}>{view.leftText}</Text>
            <Text style={st.pctText}>{`${view.percent}%`}</Text>
          </View>
          {row.notes ? <Text style={st.notes}>{row.notes}</Text> : null}

          <Text style={st.h}>Recent entries</Text>
          {list === undefined && <View accessibilityLabel="Loading" style={st.loading} />}
          {list === null && <Text style={st.muted}>Could not load the entries.</Text>}
          {Array.isArray(list) && list.length === 0 && <Text style={st.muted}>{emptyEntries(month)}</Text>}
          {Array.isArray(list) && list.map((t) => (
            <View key={t.publicId || t.id} style={st.ent}>
              <View style={st.entMain}>
                <Text style={st.entTitle} numberOfLines={1}>{t.title}</Text>
                <Text style={st.entAbout} numberOfLines={1}>{[t.categoryId?.name, formatDate(t.date)].filter(Boolean).join(' · ')}</Text>
              </View>
              <Text style={st.entAmount}>{formatAmount(t.amount)}</Text>
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={onSeeAll} style={({ pressed: p }) => [st.out, p && st.pressed]}><Text style={st.outText}>See all in Transactions</Text></Pressable>
          <View style={st.acts}>
            <Pressable accessibilityRole="button" onPress={onEdit} style={({ pressed: p }) => [st.btn, st.edit, p && st.pressed]}><Text style={st.editText}>Edit</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => { setError(''); setConfirmId(id) }} style={({ pressed: p }) => [st.btn, st.danger, p && st.pressed]}><Text style={st.dangerText}>Delete</Text></Pressable>
          </View>
        </>
      )}
      {row && confirming && (
        <>
          <Text style={st.confirmTitle}>{lines.title}</Text>
          <Text style={st.muted}>{lines.text}</Text>
          {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
          <View style={st.acts}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setConfirmId(''); setError('') }} style={({ pressed: p }) => [st.btn, st.back, p && st.pressed]}><Text style={st.outText}>Back</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={remove} style={({ pressed: p }) => [st.btn, st.danger, p && st.pressed]}>
              {busy ? <ActivityIndicator color={theme.red} /> : <Text style={st.dangerText}>Delete budget</Text>}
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
  of: { fontSize: 15, fontWeight: '600', color: theme.text3 },
  pct: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  left: { fontSize: 14, color: theme.text3 },
  pctText: { fontSize: 14, fontWeight: '700', color: theme.text },
  notes: { fontSize: 14, color: theme.text3, marginTop: 12 },
  h: { fontSize: 16, fontWeight: '700', color: theme.text, marginTop: 18, marginBottom: 2 },
  muted: { fontSize: 14, color: theme.text2, marginTop: 8, lineHeight: 20 },
  loading: { height: 64, borderRadius: 16, backgroundColor: theme.bg3, marginTop: 8 },
  ent: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.border },
  entMain: { flex: 1, minWidth: 0 },
  entTitle: { fontSize: 15, fontWeight: '700', color: theme.text },
  entAbout: { fontSize: 13, color: theme.text3 },
  entAmount: { fontSize: 15, fontWeight: '700', color: theme.text },
  out: { minHeight: 48, marginTop: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  outText: { fontSize: 15, fontWeight: '700', color: theme.text },
  acts: { flexDirection: 'row', gap: 10, marginTop: 14 },
  btn: { flex: 1, minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  edit: { backgroundColor: theme.accent },
  editText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  back: { borderWidth: 1, borderColor: theme.border },
  danger: { borderWidth: 1, borderColor: theme.red },
  dangerText: { fontSize: 15, fontWeight: '700', color: theme.red },
  confirmTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  error: { fontSize: 14, color: theme.red, marginTop: 10 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
