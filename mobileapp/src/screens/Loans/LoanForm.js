import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native'
import { withPublicIds } from '../../entryLogic'
import { formatAmount } from '../../format'
import { Icon } from '../../kit'
import DatePicker from '../../kit/DatePicker'
import Sheet from '../../kit/Sheet'
import { PickerSheet } from '../../kit/settings'
import { emiEstimate, emptyLoanForm, failure, loanAccounts, loanFormFrom, loanLocked, LOAN_TYPES, loanSaveRequest, validateLoan } from '../../loansLogic'
import { ymd } from '../../recurringLogic'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { runAction, toast } from '../Accounts/runAction'

// Add a bank loan, or change one (with `loan`). Mounted only while open. Once an EMI was paid here or a prepayment was
// made the server refuses new terms, so the amount, rate, months and first date are shown fixed and the request sends them back unchanged.
export default function LoanForm({ loan, schedule = [], onClose, onSaved }) {
  const [form, setForm] = useState(() => (loan ? loanFormFrom(loan, schedule) : emptyLoanForm()))
  const [accounts, setAccounts] = useState({ status: 'loading', list: [] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const pressed = useRef(false)
  const locked = Boolean(loan) && loanLocked(loan, schedule)

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) setAccounts({ status: 'loading', list: [] }) })
    api.request('GET', '/accounts')
      .then((res) => { if (!cancelled) setAccounts({ status: 'ready', list: loanAccounts(withPublicIds(res), loan) }) })
      .catch(() => { if (!cancelled) setAccounts({ status: 'failed', list: [] }) })
    return () => { cancelled = true }
  }, [attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch) => { setError(''); setForm((f) => ({ ...f, ...patch })) }
  const problem = validateLoan(form)
  const request = loanSaveRequest(form, loan, schedule)
  const backdated = !locked && ymd(form.startDate) < ymd(new Date())
  const estimate = locked ? '' : emiEstimate(form, formatAmount)

  const close = () => { if (!pressed.current) onClose() }
  const save = async () => {
    if (pressed.current || !request) return
    pressed.current = true
    setBusy(true)
    setError('')
    // a new loan saved twice would be two loans, so only a change may be tried again
    const result = await runAction(request, Boolean(loan), 'Loans')
    pressed.current = false
    setBusy(false)
    if (result.ok) { toast(loan ? 'Loan saved' : 'Loan added'); onSaved() } else setError(result.message || failure({}, Boolean(loan)))
  }

  const off = busy || !request || accounts.status !== 'ready'
  return (
    <Sheet visible onClose={close} label={loan ? 'change loan' : 'add bank loan'} busy={busy}
      footer={<Pressable accessibilityRole="button" disabled={off} onPress={save} style={({ pressed: p }) => [st.go, off && st.off, p && st.pressed]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={st.goText}>{loan ? 'Save' : 'Add loan'}</Text>}</Pressable>}>
      <Text style={st.title}>{loan ? 'Change loan' : 'Add bank loan'}</Text>
      {locked ? <Text style={st.lock}>An EMI or a prepayment is already recorded, so the amount, rate, months and first EMI date are fixed. You can still change the name, type and account.</Text> : null}

      <Text style={st.label}>Name</Text>
      <TextInput style={st.input} accessibilityLabel="Name" maxLength={100} placeholder="SBI Home" placeholderTextColor={theme.text3} value={form.bankName} editable={!busy} onChangeText={(bankName) => set({ bankName })} />
      <Text style={st.label}>Type</Text>
      <PickerSheet full title="Type" value={form.loanType} options={Object.entries(LOAN_TYPES).map(([value, label]) => ({ value, label }))} onChange={(loanType) => set({ loanType })} />

      <Text style={st.label}>Loan amount</Text>
      <TextInput style={[st.input, locked && st.dim]} accessibilityLabel="Loan amount" keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.text3} value={form.principal} editable={!busy && !locked} onChangeText={(principal) => set({ principal })} />
      <Text style={st.label}>Interest rate a year (%)</Text>
      <TextInput style={[st.input, locked && st.dim]} accessibilityLabel="Interest rate" keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.text3} value={form.interestRate} editable={!busy && !locked} onChangeText={(interestRate) => set({ interestRate })} />
      <Text style={st.label}>Months</Text>
      <TextInput style={[st.input, locked && st.dim]} accessibilityLabel="Months" keyboardType="number-pad" placeholder="12" placeholderTextColor={theme.text3} value={form.tenureMonths} editable={!busy && !locked} onChangeText={(tenureMonths) => set({ tenureMonths })} />
      {estimate ? <Text style={st.good}>{estimate}</Text> : null}
      <Text style={st.label}>First EMI date</Text>
      <DatePicker title="First EMI date" value={form.startDate} disabled={busy || locked} onChange={(startDate) => set({ startDate })} />

      {backdated && (
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: form.pastPaid }} disabled={busy} onPress={() => set({ pastPaid: !form.pastPaid })} style={st.check}>
          <View style={[st.box, form.pastPaid && st.boxOn]}>{form.pastPaid ? <Icon name="Check" size={16} color="#fff" /> : null}</View>
          <Text style={st.checkText}>EMIs due before today are already paid</Text>
        </Pressable>
      )}

      <Text style={st.label}>Account <Text style={st.optional}>(optional)</Text></Text>
      {accounts.status === 'loading' && <View accessibilityLabel="Loading" style={st.loading} />}
      {accounts.status === 'failed' && (
        <View>
          <Text style={st.error}>Could not load your accounts.</Text>
          <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={({ pressed: p }) => [st.retry, p && st.pressed]}><Text style={st.retryText}>Try again</Text></Pressable>
        </View>
      )}
      {accounts.status === 'ready' && (
        <PickerSheet full title="Account" placeholder="None" value={form.associatedAccountId || 'none'} options={[{ value: 'none', label: 'None' }, ...accounts.list.map((a) => ({ value: a.publicId, label: a.name }))]} onChange={(v) => set({ associatedAccountId: v === 'none' ? '' : v })} />
      )}

      {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
      {!error && problem && (form.bankName || form.principal) ? <Text style={st.hint}>{problem}</Text> : null}
    </Sheet>
  )
}

const st = createStyles((theme) => ({
  title: { fontSize: 20, fontWeight: '700', color: theme.text },
  lock: { fontSize: 13, color: theme.text2, backgroundColor: theme.bg3, borderRadius: 14, padding: 12, marginTop: 12, lineHeight: 18 },
  label: { fontSize: 14, fontWeight: '700', color: theme.text, marginTop: 16, marginBottom: 6 },
  optional: { fontWeight: '400', color: theme.text3, fontSize: 12 },
  input: { minHeight: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2, fontSize: 16, color: theme.text },
  dim: { opacity: 0.55 },
  good: { fontSize: 14, color: theme.green, marginTop: 8 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginTop: 12 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: theme.text3, alignItems: 'center', justifyContent: 'center' },
  boxOn: { borderColor: theme.accent, backgroundColor: theme.accent },
  checkText: { flex: 1, fontSize: 14, color: theme.text },
  loading: { height: 52, borderRadius: 16, backgroundColor: theme.bg3 },
  error: { fontSize: 14, color: theme.red, marginTop: 12 },
  hint: { fontSize: 13, color: theme.red, marginTop: 10 },
  retry: { minHeight: 44, marginTop: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontSize: 15, fontWeight: '700', color: theme.text },
  go: { minHeight: 52, marginTop: 12, borderRadius: 999, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  goText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] }
}))
