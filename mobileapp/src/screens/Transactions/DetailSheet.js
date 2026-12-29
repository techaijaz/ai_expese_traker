import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { formatAmount, formatDate } from '../../format'
import Sheet from '../../kit/Sheet'
import { lockOf } from '../../editLogic'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { deleteNote, readEntry } from '../../transactionsLogic'

// One entry and what can be done with it. Deleting asks first, and the server does all of the work: balances,
// people, instalments and the refusals (a deleted account, a prepayment) are its rules. Edit opens the + form on this entry.
export default function DetailSheet({ txn, onClose, onDeleted, onEdit }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pressed = useRef(false) // state updates too late for a fast second tap
  const e = txn ? readEntry(txn) : null
  const lock = txn ? lockOf(txn) : ''

  const close = () => {
    if (pressed.current) return // a delete is on its way; its answer must land here
    setConfirming(false)
    setError('')
    onClose()
  }
  const remove = async () => {
    if (pressed.current) return
    pressed.current = true
    setBusy(true)
    setError('')
    try {
      await api.request('DELETE', `/transactions/${txn.publicId || txn.id}`)
      setConfirming(false)
      onDeleted()
    } catch (err) {
      setError(err?.message || 'Could not delete this entry.')
    } finally {
      pressed.current = false
      setBusy(false)
    }
  }

  const lines = txn && [
    ['Date', formatDate(txn.date)],
    [txn.targetAccountId?.name ? 'From → To' : 'Account', e.route],
    ['Category', txn.categoryId?.name],
    ['Person', txn.partyId?.name],
    ['Status', e.pending && 'Pending'],
    ['Notes', txn.notes],
    ['Tags', Array.isArray(txn.tags) ? txn.tags.join(', ') : '']
  ].filter(([, value]) => value)

  return (
    <Sheet visible={Boolean(txn)} onClose={close} label="details">
      {txn && !confirming && (
        <>
          <Text style={st.kind}>{e.label}</Text>
          <Text style={[st.amount, e.tone === 'in' && { color: theme.green }]}>{`${e.sign}${formatAmount(txn.amount)}`}</Text>
          <Text style={st.title}>{e.title}</Text>
          <View style={st.lines}>
            {lines.map(([name, value]) => (
              <View key={name} style={st.line}><Text style={st.name}>{name}</Text><Text style={st.value}>{value}</Text></View>
            ))}
          </View>
          {e.frozen ? (
            <Text style={st.note}>{lock}</Text>
          ) : (
            <>
              <View style={st.acts}>
                {!lock && onEdit ? <Pressable accessibilityRole="button" onPress={() => onEdit(txn)} style={({ pressed: p }) => [st.btn, st.edit, p && st.pressed]}><Text style={st.editText}>Edit</Text></Pressable> : null}
                <Pressable accessibilityRole="button" onPress={() => setConfirming(true)} style={({ pressed: p }) => [st.btn, st.danger, p && st.pressed]}><Text style={st.dangerText}>Delete</Text></Pressable>
              </View>
              {lock ? <Text style={st.note}>{lock}</Text> : null}
            </>
          )}
        </>
      )}
      {txn && confirming && (
        <>
          <Text style={st.confirmTitle}>Delete this entry?</Text>
          <Text style={st.note}>{`${e.title}, ${formatAmount(txn.amount)}. ${deleteNote(txn, formatAmount)} This cannot be undone.`}</Text>
          {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
          <View style={st.acts}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setConfirming(false); setError('') }} style={({ pressed: p }) => [st.btn, st.out, p && st.pressed]}><Text style={st.outText}>Keep it</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={remove} style={({ pressed: p }) => [st.btn, st.danger, p && st.pressed]}>
              {busy ? <ActivityIndicator color={theme.red} /> : <Text style={st.dangerText}>Delete</Text>}
            </Pressable>
          </View>
        </>
      )}
    </Sheet>
  )
}

const st = createStyles((theme) => ({
  kind: { fontSize: 14, fontWeight: '600', color: theme.text3 },
  amount: { fontSize: 32, fontWeight: '700', color: theme.text },
  title: { fontSize: 16, fontWeight: '700', color: theme.text, marginTop: 2 },
  lines: { marginTop: 14 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.border },
  name: { fontSize: 14, color: theme.text3 },
  value: { flex: 1, textAlign: 'right', fontSize: 14, fontWeight: '600', color: theme.text },
  note: { fontSize: 14, color: theme.text2, marginTop: 10 },
  confirmTitle: { fontSize: 18, fontWeight: '700', color: theme.text, marginBottom: 4 },
  error: { fontSize: 14, color: theme.red, marginTop: 10 },
  acts: { flexDirection: 'row', gap: 10, marginTop: 18 },
  btn: { flex: 1, minHeight: 48, borderRadius: theme.radius.pill, alignItems: 'center', justifyContent: 'center' },
  out: { borderWidth: 1, borderColor: theme.border },
  outText: { fontSize: 15, fontWeight: '700', color: theme.text },
  edit: { backgroundColor: theme.accent },
  editText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  danger: { borderWidth: 1, borderColor: theme.red },
  dangerText: { fontSize: 15, fontWeight: '700', color: theme.red },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
