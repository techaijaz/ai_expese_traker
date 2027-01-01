import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { formatAmount } from '../../format'
import Sheet from '../../kit/Sheet'
import { deleteLines, deleteRequest, detailView, failure, nextPending, scheduleView } from '../../loansLogic'
import { createStyles, theme } from '../../theme'
import { runAction, toast } from '../Accounts/runAction'

// One bank loan: what is left, the EMIs, and Pay EMI, Prepay, Change and Remove (which asks first). `detail` is the loan
// as the page loaded it ({ data: { loan, schedule }, error, load }); while Pay EMI, Prepay or Change is open this sheet is hidden, not closed.
export default function BankLoanSheet({ loanId, detail, hidden, onClose, onPay, onPrepay, onEdit, onRemoved }) {
  const [all, setAll] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pressed = useRef(false)
  const { data } = detail
  const loan = data?.loan
  const open = loan ? loan.status !== 'CLOSED' : false

  const close = () => {
    if (pressed.current) return
    setAll(false); setConfirming(false); setError('')
    onClose()
  }
  const remove = async () => {
    if (pressed.current) return
    pressed.current = true
    setBusy(true)
    setError('')
    const result = await runAction(deleteRequest(loan), true, 'Loans')
    pressed.current = false
    setBusy(false)
    if (result.ok) { toast(`${loan.bankName} removed`); setConfirming(false); setAll(false); onRemoved() } else setError(result.message || failure({}, true))
  }

  const view = loan ? detailView(loan, formatAmount) : null
  const next = data ? nextPending(data.schedule) : undefined
  const sched = data ? scheduleView(data.schedule, all, formatAmount) : null
  return (
    <Sheet visible={Boolean(loanId) && !hidden} onClose={close} label="loan" busy={busy}>
      {!loan && !detail.error && <View accessibilityLabel="Loading" style={st.loading} />}
      {!loan && detail.error ? (
        <View>
          <Text style={st.error}>Could not load this loan.</Text>
          <Pressable accessibilityRole="button" onPress={detail.load} style={({ pressed: p }) => [st.retry, p && st.pressed]}><Text style={st.retryText}>Try again</Text></Pressable>
        </View>
      ) : null}
      {loan && !confirming && (
        <>
          <Text style={st.name}>{loan.bankName}</Text>
          <Text style={st.big}>{view.title}</Text>
          <Text style={st.muted}>{view.subtitle}</Text>
          {detail.error ? (
            <View style={st.strip}>
              <Text accessibilityRole="alert" style={st.stripText}>Could not refresh this loan.</Text>
              <Pressable accessibilityRole="button" onPress={detail.load} style={({ pressed: p }) => [st.small, p && st.pressed]}><Text style={st.smallText}>Try again</Text></Pressable>
            </View>
          ) : null}

          {open && (
            <View style={st.acts}>
              {next ? <Pressable accessibilityRole="button" onPress={onPay} style={({ pressed: p }) => [st.btn, st.primary, p && st.pressed]}><Text style={st.primaryText}>{`Pay EMI · ${formatAmount(Number(next.emiAmount))}`}</Text></Pressable> : null}
              <Pressable accessibilityRole="button" onPress={onPrepay} style={({ pressed: p }) => [st.btn, st.back, p && st.pressed]}><Text style={st.outText}>Prepay</Text></Pressable>
            </View>
          )}

          <Text style={st.h}>{sched.heading}</Text>
          {sched.rows.map((r, i) => (
            <View key={r.key} style={[st.ent, i === 0 && st.entFirst]}>
              <View style={st.entMain}>
                <Text style={st.entTitle} numberOfLines={1}>{r.title}</Text>
                <Text style={[st.entAbout, r.late && { color: theme.red }]} numberOfLines={1}>{r.line}</Text>
              </View>
              <Text style={[st.entAmount, r.paid && { color: theme.text3 }]}>{r.amount}</Text>
            </View>
          ))}
          {sched.showAll ? <Pressable accessibilityRole="button" onPress={() => setAll(true)} style={({ pressed: p }) => [st.more, p && st.pressed]}><Text style={st.moreText}>{sched.showAll}</Text></Pressable> : null}

          <View style={st.acts}>
            <Pressable accessibilityRole="button" onPress={onEdit} style={({ pressed: p }) => [st.btn, st.back, p && st.pressed]}><Text style={st.outText}>Change</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={() => { setError(''); setConfirming(true) }} style={({ pressed: p }) => [st.btn, st.danger, p && st.pressed]}><Text style={st.dangerText}>Remove</Text></Pressable>
          </View>
        </>
      )}
      {loan && confirming && (
        <>
          <Text style={st.confirmTitle}>{deleteLines(loan).title}</Text>
          <Text style={st.muted}>{deleteLines(loan).text}</Text>
          {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
          <View style={st.acts}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setConfirming(false); setError('') }} style={({ pressed: p }) => [st.btn, st.back, p && st.pressed]}><Text style={st.outText}>Back</Text></Pressable>
            <Pressable accessibilityRole="button" disabled={busy} onPress={remove} style={({ pressed: p }) => [st.btn, st.danger, p && st.pressed]}>{busy ? <ActivityIndicator color={theme.red} /> : <Text style={st.dangerText}>Remove</Text>}</Pressable>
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
  loading: { height: 120, borderRadius: 16, backgroundColor: theme.bg3, marginTop: 12 },
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 10 },
  stripText: { flex: 1, fontSize: 13, color: theme.red },
  small: { minHeight: 40, paddingHorizontal: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  smallText: { fontSize: 14, fontWeight: '700', color: theme.text },
  h: { fontSize: 16, fontWeight: '700', color: theme.text, marginTop: 18, marginBottom: 2 },
  ent: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.border },
  entFirst: { borderTopWidth: 0 },
  entMain: { flex: 1, minWidth: 0 },
  entTitle: { fontSize: 15, fontWeight: '700', color: theme.text },
  entAbout: { fontSize: 13, color: theme.text3 },
  entAmount: { fontSize: 15, fontWeight: '700', color: theme.text },
  more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontSize: 14, fontWeight: '700', color: theme.accent },
  acts: { flexDirection: 'row', gap: 8, marginTop: 14 },
  btn: { flex: 1, minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  primary: { backgroundColor: theme.accent },
  primaryText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  back: { borderWidth: 1, borderColor: theme.border },
  outText: { fontSize: 15, fontWeight: '700', color: theme.text },
  danger: { borderWidth: 1, borderColor: theme.red },
  dangerText: { fontSize: 15, fontWeight: '700', color: theme.red },
  confirmTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  error: { fontSize: 14, color: theme.red, marginTop: 10 },
  retry: { minHeight: 44, marginTop: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontSize: 15, fontWeight: '700', color: theme.text },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
