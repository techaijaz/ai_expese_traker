import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native'
import { availableOf, withPublicIds } from '../../entryLogic'
import { formatAmount } from '../../format'
import DatePicker from '../../kit/DatePicker'
import Sheet from '../../kit/Sheet'
import { PickerSheet } from '../../kit/settings'
import { endMonth, failure, payAccounts, payDefault, prepayCheck, prepayDateProblem, prepayRequest, savingsLine, shortNote, simulateRequest } from '../../loansLogic'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { runAction, toast } from '../Accounts/runAction'

// Pay part of the loan early. The EMI stays the same and the loan ends sooner. Mounted only while open, so it starts fresh.
export default function Prepay({ loan, schedule, onClose }) {
  const left = Number(loan.outstandingBalance)
  const [amount, setAmount] = useState('')
  const [accountId, setAccountId] = useState('')
  const [day, setDay] = useState(() => new Date())
  const [accounts, setAccounts] = useState({ status: 'loading', list: [] })
  const [sim, setSim] = useState({ value: 0, data: null })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const pressed = useRef(false)

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) setAccounts({ status: 'loading', list: [] }) })
    api.request('GET', '/accounts')
      .then((res) => {
        if (cancelled) return
        const list = payAccounts(withPublicIds(res))
        setAccounts({ status: 'ready', list })
        setAccountId(payDefault(list, loan))
      })
      .catch(() => { if (!cancelled) setAccounts({ status: 'failed', list: [] }) })
    return () => { cancelled = true }
  }, [attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const check = prepayCheck(amount, left, formatAmount)
  // what the saving is worth: asked after a short pause, and an answer for an older amount is dropped
  useEffect(() => {
    const request = simulateRequest(loan, check.value)
    if (!request) return undefined
    let cancelled = false
    const timer = setTimeout(() => {
      api.request(request.method, request.path, request.body).then((data) => { if (!cancelled) setSim({ value: check.value, data }) }).catch(() => {})
    }, 300)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [check.value]) // eslint-disable-line react-hooks/exhaustive-deps
  const preview = sim.value === check.value ? sim.data : null

  const chosen = accounts.list.find((a) => a.publicId === accountId)
  const dateProblem = prepayDateProblem(day)
  const request = prepayRequest(loan, { amount, accountId, date: day })
  const warning = check.ok ? shortNote(chosen, check.value, formatAmount) : ''
  const saves = check.ok ? savingsLine(preview, check.value, left, formatAmount) : ''
  const ends = check.ok && check.value < left ? endMonth(loan, schedule, preview) : ''

  const close = () => { if (!pressed.current) onClose() }
  const save = async () => {
    if (pressed.current || !request) return
    pressed.current = true
    setBusy(true)
    setError('')
    // money moves once: with no answer the person checks Transactions first, so this is not offered again blindly
    const result = await runAction(request, false, 'Loans')
    setBusy(false)
    if (result.ok) { toast(check.value >= left ? 'Loan paid off' : 'Prepayment saved'); pressed.current = false; onClose() } else { pressed.current = false; setError(result.message || failure({}, false)) }
  }

  const off = busy || !request || accounts.status !== 'ready'
  return (
    <Sheet visible onClose={close} label="prepay" busy={busy}
      footer={<Pressable accessibilityRole="button" disabled={off} onPress={save} style={({ pressed: p }) => [st.go, off && st.off, p && st.pressed]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={st.goText}>Prepay</Text>}</Pressable>}>
      <Text style={st.title}>{`Prepay · ${loan.bankName}`}</Text>
      <Text style={st.text}>{`${formatAmount(left)} is left on this loan. The EMI stays the same and the loan ends sooner.`}</Text>
      <Text style={st.label}>Amount</Text>
      <TextInput style={st.input} accessibilityLabel="Amount" keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.text3} value={amount} editable={!busy} onChangeText={setAmount} />
      {check.problem ? <Text style={st.bad}>{check.problem}</Text> : null}
      {saves ? <Text style={st.good}>{saves}</Text> : null}
      {ends ? <Text style={st.text}>{`The loan then ends in ${ends}.`}</Text> : null}

      <Text style={st.label}>From account</Text>
      {accounts.status === 'loading' && <View accessibilityLabel="Loading" style={st.loading} />}
      {accounts.status === 'failed' && (
        <View>
          <Text style={st.bad}>Could not load your accounts.</Text>
          <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={({ pressed: p }) => [st.retry, p && st.pressed]}><Text style={st.retryText}>Try again</Text></Pressable>
        </View>
      )}
      {accounts.status === 'ready' && (
        <PickerSheet full title="Account" placeholder="Choose an account" value={accountId} options={accounts.list.map((a) => ({ value: a.publicId, label: a.name }))} onChange={setAccountId}
          hint={availableOf(chosen) === null ? undefined : `Available ${formatAmount(availableOf(chosen))}`} />
      )}
      {warning ? <Text style={st.warn}>{warning}</Text> : null}

      <Text style={st.label}>Date</Text>
      <DatePicker title="Date" value={day} disabled={busy} onChange={setDay} />
      {dateProblem ? <Text style={st.bad}>{dateProblem}</Text> : null}
      <Text style={st.note}>It is sent once. If the answer does not come back, check Loans before trying again.</Text>
      {error ? <Text accessibilityRole="alert" style={st.bad}>{error}</Text> : null}
    </Sheet>
  )
}

const st = createStyles((theme) => ({
  title: { fontSize: 20, fontWeight: '700', color: theme.text },
  text: { fontSize: 14, color: theme.text2, marginTop: 8, lineHeight: 20 },
  label: { fontSize: 14, fontWeight: '700', color: theme.text, marginTop: 16, marginBottom: 6 },
  input: { minHeight: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2, fontSize: 16, color: theme.text },
  good: { fontSize: 14, color: theme.green, marginTop: 8 },
  bad: { fontSize: 14, color: theme.red, marginTop: 8 },
  warn: { fontSize: 13, color: theme.amber, marginTop: 8, lineHeight: 18 },
  note: { fontSize: 13, color: theme.text3, marginTop: 14, lineHeight: 18 },
  loading: { height: 52, borderRadius: 16, backgroundColor: theme.bg3 },
  retry: { minHeight: 44, marginTop: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontSize: 15, fontWeight: '700', color: theme.text },
  go: { minHeight: 52, marginTop: 12, borderRadius: 999, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  goText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] }
}))
