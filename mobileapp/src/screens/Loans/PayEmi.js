import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { availableOf, withPublicIds } from '../../entryLogic'
import { formatAmount } from '../../format'
import Sheet from '../../kit/Sheet'
import { PickerSheet } from '../../kit/settings'
import { failure, nextPending, payAccounts, payDefault, payLine, payRequest, shortNote } from '../../loansLogic'
import { api } from '../../session'
import { createStyles } from '../../theme'
import { runAction, toast } from '../Accounts/runAction'

// Pay the next EMI of one loan. Shared by the Loans page and the Dashboard, so it loads the loan itself. The EMI it asks
// about is copied when the answer arrives: if a payment that timed out had saved, "Try again" must not pay the next one
// too (the server says "already paid" for the copied one). `loanId` empty = closed.
export default function PayEmi({ loanId, onClose }) {
  const [state, setState] = useState({ status: 'loading' })
  const [accountId, setAccountId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const pressed = useRef(false)

  useEffect(() => {
    if (!loanId) return undefined
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) { setState({ status: 'loading' }); setError('') } })
    Promise.all([api.request('GET', `/formal-loans/${loanId}`), api.request('GET', '/accounts')])
      .then(([detail, accounts]) => {
        if (cancelled) return
        const list = payAccounts(withPublicIds(accounts))
        const loan = detail.loan
        setState({ status: 'ready', loan, next: nextPending(detail.schedule || []), list })
        setAccountId(payDefault(list, loan))
      })
      .catch(() => { if (!cancelled) setState({ status: 'failed' }) })
    return () => { cancelled = true }
  }, [loanId, attempt])

  const close = () => { if (!pressed.current) { setError(''); onClose() } }
  const { loan, next, list } = state
  const chosen = list?.find((a) => a.publicId === accountId)
  const warning = next ? shortNote(chosen, Number(next.emiAmount), formatAmount) : ''
  const canPay = state.status === 'ready' && next && accountId && !busy

  const pay = async () => {
    if (pressed.current || !canPay) return
    pressed.current = true
    setBusy(true)
    setError('')
    // the same installment every time: a second press after an answer that never came is refused as "already paid"
    const result = await runAction(payRequest(next, accountId), true, 'Loans')
    pressed.current = false
    setBusy(false)
    if (result.ok) { toast(`EMI ${next.installmentNo} paid`); onClose() } else setError(result.message || failure({}, true))
  }

  return (
    <Sheet visible={Boolean(loanId)} onClose={close} label="pay EMI" busy={busy}
      footer={state.status === 'ready' && next ? <Pressable accessibilityRole="button" disabled={!canPay} onPress={pay} style={({ pressed: p }) => [st.go, !canPay && st.off, p && st.pressed]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={st.goText}>{`Pay ${formatAmount(Number(next.emiAmount))}`}</Text>}</Pressable> : null}>
      <Text style={st.title}>{loan ? `Pay EMI · ${loan.bankName}` : 'Pay EMI'}</Text>
      {state.status === 'loading' && <View accessibilityLabel="Loading" style={st.loading} />}
      {state.status === 'failed' && (
        <View>
          <Text style={st.error}>Could not load this loan.</Text>
          <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={({ pressed: p }) => [st.retry, p && st.pressed]}><Text style={st.retryText}>Try again</Text></Pressable>
        </View>
      )}
      {state.status === 'ready' && !next && <Text style={st.text}>Every EMI of this loan is paid.</Text>}
      {state.status === 'ready' && next && (
        <>
          <Text style={st.big}>{formatAmount(Number(next.emiAmount))}</Text>
          <Text style={st.text}>{`EMI ${next.installmentNo} · ${formatAmount(Number(next.principalComponent))} principal, ${formatAmount(Number(next.interestComponent))} interest`}</Text>
          <Text style={st.label}>Pay from</Text>
          <PickerSheet full title="Account" placeholder="Choose an account" value={accountId} options={list.map((a) => ({ value: a.publicId, label: a.name }))} onChange={setAccountId}
            hint={availableOf(chosen) === null ? undefined : `Available ${formatAmount(availableOf(chosen))}`} />
          {warning ? <Text style={st.warn}>{warning}</Text> : null}
          <Text style={st.text}>{payLine(next, formatAmount)}</Text>
          {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
        </>
      )}
    </Sheet>
  )
}

const st = createStyles((theme) => ({
  title: { fontSize: 20, fontWeight: '700', color: theme.text },
  big: { fontSize: 28, fontWeight: '700', color: theme.text, marginTop: 8 },
  text: { fontSize: 14, color: theme.text2, marginTop: 8, lineHeight: 20 },
  label: { fontSize: 14, fontWeight: '700', color: theme.text, marginTop: 16, marginBottom: 6 },
  warn: { fontSize: 13, color: theme.amber, marginTop: 8, lineHeight: 18 },
  error: { fontSize: 14, color: theme.red, marginTop: 12 },
  loading: { height: 120, borderRadius: 16, backgroundColor: theme.bg3, marginTop: 12 },
  retry: { minHeight: 44, marginTop: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontSize: 15, fontWeight: '700', color: theme.text },
  go: { minHeight: 52, marginTop: 12, borderRadius: 999, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  goText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] }
}))
