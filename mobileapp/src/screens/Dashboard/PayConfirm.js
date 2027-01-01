import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { formatAmount } from '../../format'
import Sheet from '../../kit/Sheet'
import { failure, payLine, payRequest } from '../../recurringLogic'
import { createStyles } from '../../theme'
import { runAction, toast } from '../Accounts/runAction'

// Marking a repeating payment paid asks first. `payment` is copied when the sheet opens: a reload may replace the row
// with the next date, and this must still add the date that was read. It lives on the Dashboard, outside the card, so a
// failed refresh of the card cannot take the sheet (and its message) away.
export default function PayConfirm({ payment, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pressed = useRef(false)
  const close = () => { if (!pressed.current) { setError(''); onClose() } }
  const confirm = async () => {
    if (pressed.current || !payment) return
    pressed.current = true
    setBusy(true)
    setError('')
    const result = await runAction(payRequest({ publicId: payment.id, nextDueDate: payment.dueDate }), true, 'Recurring')
    pressed.current = false
    setBusy(false)
    if (result.ok) { toast(`${payment.title} marked paid`); onClose() } else setError(result.message || failure({}, true))
  }
  return (
    <Sheet visible={Boolean(payment)} onClose={close} label="mark paid" busy={busy}>
      {payment && (
        <>
          <Text style={st.title}>{`Mark ${payment.title} as paid?`}</Text>
          <Text style={st.text}>{payLine(payment, formatAmount)}</Text>
          {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
          <View style={st.acts}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={close} style={({ pressed: down }) => [st.btn, st.cancel, down && st.down]}><Text style={st.cancelText}>Cancel</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={confirm} style={({ pressed: down }) => [st.btn, st.yes, busy && st.dim, down && st.down]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={st.yesText}>Mark paid</Text>}</Pressable>
          </View>
        </>
      )}
    </Sheet>
  )
}

const st = createStyles((theme) => ({
  title: { fontSize: 18, fontWeight: '700', color: theme.text },
  text: { fontSize: 14, color: theme.text2, marginTop: 8, lineHeight: 20 },
  error: { fontSize: 14, color: theme.red, marginTop: 10 },
  acts: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btn: { flex: 1, minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  cancel: { borderWidth: 1, borderColor: theme.border },
  cancelText: { fontSize: 15, fontWeight: '700', color: theme.text },
  yes: { backgroundColor: theme.accent },
  yesText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  dim: { opacity: 0.45 },
  down: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
