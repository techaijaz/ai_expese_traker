import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { canBeDefault, createRequest, editRequest, emptyForm, formFrom, NETWORKS, NEEDS_DIGITS, NEW_TYPES, validateAccount, withNetwork, withType } from '../../accountForm'
import { formatAmount } from '../../format'
import { Icon } from '../../kit'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { runAction, toast } from './runAction'

const symbol = () => formatAmount(0, 0).replace(/[\d.,\s-]/g, '')

// The opening balance as saved (the form edits it, not today's balance). undefined loading, null failed, a number once known.
function useOpening(account) {
  const [opening, setOpening] = useState(account && account.type !== 'INVESTMENT' ? undefined : null)
  useEffect(() => {
    if (!account || account.type === 'INVESTMENT') return undefined
    let cancelled = false
    api.request('GET', `/accounts/${account.publicId}/opening-balance`)
      .then((res) => !cancelled && setOpening(Number(res?.amount ?? 0)))
      .catch(() => !cancelled && setOpening(null))
    return () => { cancelled = true }
  }, [account])
  return opening
}

const Label = ({ children, right }) => <View style={st.labelRow}><Text style={st.label}>{children}</Text>{right ? <Text style={st.optional}>{right}</Text> : null}</View>

function Form({ account, onClose, onDone, workingRef }) {
  const { top, bottom } = useSafeAreaInsets()
  const edit = Boolean(account)
  const opening = useOpening(account)
  const [form, setForm] = useState(() => (edit ? formFrom(account, null) : emptyForm()))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const guard = useRef(false)
  const loaded = typeof opening === 'number'
  // the opening balance arrives after the form opened: fill it in unless the person has typed already
  useEffect(() => {
    if (loaded) setForm((f) => (f.balance === '' ? { ...f, balance: String(opening) } : f)) // eslint-disable-line react-hooks/set-state-in-effect
  }, [loaded, opening])

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const { type } = form
  const card = type === 'CREDIT_CARD'
  const investment = type === 'INVESTMENT'
  const close = () => { if (!busy) onClose() }
  const balanceOff = edit && !investment && !loaded // still loading or failed: not editable, not sent

  const save = async () => {
    if (guard.current) return
    const problem = validateAccount(form, { account, opening: loaded ? opening : null })
    if (problem) return setError(problem)
    const request = edit ? editRequest(account, form, loaded ? opening : null) : createRequest(form)
    if (!request) return setError('Nothing was changed.')
    guard.current = true
    workingRef.current = true
    setBusy(true)
    setError('')
    // adding twice makes two accounts, so with no answer the person is told to look first; an edit sets values, so trying again is safe
    const result = await runAction(request, edit, 'Accounts')
    guard.current = false
    workingRef.current = false
    setBusy(false)
    if (!result.ok) return setError(result.message)
    toast(edit ? 'Changes saved' : 'Account added')
    onDone()
  }

  const money = (key, label, hint, off) => (
    <View>
      <Label>{label}</Label>
      <View style={[st.money, off && st.dim]}>
        <Text style={st.currency}>{symbol()}</Text>
        <TextInput style={st.moneyInput} accessibilityLabel={label} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.text3} value={form[key]} editable={!busy && !off} onChangeText={(v) => set({ [key]: v })} />
      </View>
      {hint ? <Text style={st.hint}>{hint}</Text> : null}
    </View>
  )
  const days = (key, label) => (
    <View style={st.half}>
      <Label>{label}</Label>
      <TextInput style={st.input} accessibilityLabel={label} keyboardType="number-pad" maxLength={2} placeholder="1 to 31" placeholderTextColor={theme.text3} value={form[key]} editable={!busy} onChangeText={(v) => set({ [key]: v.replace(/\D/g, '') })} />
    </View>
  )
  const balanceLabel = card ? (edit ? 'Owed when you added it' : 'Owed today') : edit ? 'Balance when you added it' : 'Balance today'
  const balanceHint = edit && !investment ? (opening === undefined ? 'Loading…' : opening === null ? 'Could not load it. Close and open again to change it.' : 'Changing this fixes the opening entry. To match what your bank shows today, use Correct balance.') : undefined

  return (
    <KeyboardAvoidingView behavior="padding" style={[st.root, { paddingTop: top }]}>
      <View style={st.head}>
        <Text style={st.title} numberOfLines={1}>{edit ? `Edit ${account.name}` : 'Add account'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" disabled={busy} onPress={close} hitSlop={10} style={({ pressed }) => [st.x, pressed && st.pressed]}><Icon name="X" size={22} color={theme.text} /></Pressable>
      </View>
      {!edit ? (
        <View style={st.tabs} pointerEvents={busy ? 'none' : 'auto'}>
          {NEW_TYPES.map(([key, label]) => (
            <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: type === key }} onPress={() => setForm((f) => withType(f, key))} style={({ pressed }) => [st.tab, type === key && st.tabOn, pressed && st.pressed]}>
              <Text style={[st.tabText, type === key && st.tabTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <ScrollView style={st.scroll} contentContainerStyle={st.body} keyboardShouldPersistTaps="handled" pointerEvents={busy ? 'none' : 'auto'}>
        {type === 'CASH' ? null : <Label>Name</Label>}
        {type === 'CASH' ? null : <TextInput style={st.input} accessibilityLabel="Name" placeholder={card ? 'e.g. SBI Card' : 'e.g. HDFC Savings'} placeholderTextColor={theme.text3} maxLength={50} value={form.name} editable={!busy} onChangeText={(name) => set({ name })} />}
        {NEEDS_DIGITS.includes(type) ? (
          <View>
            <Label>Last 4 digits</Label>
            <TextInput style={st.input} accessibilityLabel="Last 4 digits" keyboardType="number-pad" maxLength={4} placeholder="1234" placeholderTextColor={theme.text3} value={form.accountNumber} editable={!busy} onChangeText={(v) => set({ accountNumber: v.replace(/\D/g, '') })} />
            <Text style={st.hint}>Bank SMS are matched to this account by these digits.</Text>
          </View>
        ) : null}
        {investment ? (
          <View>
            {money('investedAmount', 'Invested')}
            {money('currentAmount', 'Current value', 'Leave blank to use the invested amount.')}
          </View>
        ) : money('balance', balanceLabel, balanceHint, balanceOff)}
        {card ? (
          <View>
            {money('creditLimit', 'Credit limit')}
            <View style={st.two}>{days('statementDay', 'Statement day')}{days('dueDay', 'Due day')}</View>
            <Text style={st.hint}>Fill both days or leave both empty. They give the Pay by date.</Text>
            {edit ? money('lastBillAmount', 'Latest bill (optional)', 'The amount on your latest statement. Pay next shows it until the next statement comes.') : null}
            <Label right="Optional">Card network</Label>
            <View style={st.chips}>
              {NETWORKS.map((n) => (
                <Pressable key={n.value} accessibilityRole="button" accessibilityState={{ selected: form.creditCardType === n.value }} onPress={() => setForm((f) => withNetwork(f, f.creditCardType === n.value ? '' : n.value))} style={({ pressed }) => [st.chip, form.creditCardType === n.value && st.chipOn, pressed && st.pressed]}>
                  <Text style={[st.chipText, form.creditCardType === n.value && st.chipTextOn]}>{n.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
        {canBeDefault(type, form.creditCardType) ? (
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: form.isDefault }} onPress={() => set({ isDefault: !form.isDefault })} style={({ pressed }) => [st.check, pressed && st.pressed]}>
            <View style={[st.box, form.isDefault && st.boxOn]}>{form.isDefault ? <Icon name="Check" size={16} color="#fff" strokeWidth={3} /> : null}</View>
            <Text style={st.checkText}>Use as default account</Text>
          </Pressable>
        ) : card ? <Text style={st.hint}>Only a RuPay card can be the default account.</Text> : null}
      </ScrollView>
      <View style={[st.foot, { paddingBottom: 12 + bottom }]}>
        {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={edit ? 'Save changes' : 'Add account'} disabled={busy} onPress={save} style={({ pressed }) => [st.save, busy && st.off, pressed && st.pressed]}>
          {busy ? <View style={st.saving}><ActivityIndicator color="#fff" /><Text style={st.saveText}>Saving…</Text></View> : <Text style={st.saveText}>{edit ? 'Save changes' : 'Add account'}</Text>}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  )
}

// Add (no account) and Edit (an account) in one form. Mounted only while open.
export default function AccountForm({ open, account, onClose, onDone }) {
  if (!open) return null
  return <Open account={account} onClose={onClose} onDone={onDone} />
}

function Open({ account, onClose, onDone }) {
  const workingRef = useRef(false) // a save in flight must finish and be reported first: Android back waits for it
  return (
    <Modal visible animationType="slide" onRequestClose={() => { if (!workingRef.current) onClose() }} statusBarTranslucent>
      <SafeAreaProvider><Form account={account} onClose={onClose} onDone={onDone} workingRef={workingRef} /></SafeAreaProvider>
    </Modal>
  )
}

const st = createStyles((theme) => ({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { flex: 1, fontSize: 22, fontWeight: '700', color: theme.text },
  x: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg3 },
  tabs: { flexDirection: 'row', marginHorizontal: 20, padding: 4, borderRadius: 999, backgroundColor: theme.bg3 },
  tab: { flex: 1, minHeight: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: theme.accent },
  tabText: { fontSize: 14, fontWeight: '700', color: theme.text2 },
  tabTextOn: { color: '#fff' },
  scroll: { flex: 1 },
  body: { paddingHorizontal: 20, paddingBottom: 24 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 16, marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '700', color: theme.text },
  optional: { fontSize: 12, color: theme.text3 },
  input: { minHeight: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2, fontSize: 16, color: theme.text },
  money: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2 },
  dim: { opacity: 0.5 },
  currency: { fontSize: 22, fontWeight: '700', color: theme.text3 },
  moneyInput: { flex: 1, fontSize: 22, fontWeight: '700', color: theme.text, paddingVertical: 8 },
  hint: { marginTop: 8, fontSize: 12, color: theme.text3, lineHeight: 17 },
  two: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 40, justifyContent: 'center', borderWidth: 1, borderColor: theme.border, borderRadius: 999, paddingHorizontal: 16, backgroundColor: theme.bg2 },
  chipOn: { backgroundColor: theme.accent, borderColor: 'transparent' },
  chipText: { fontSize: 14, fontWeight: '700', color: theme.text },
  chipTextOn: { color: '#fff' },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, marginTop: 10 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: theme.accent, borderColor: theme.accent },
  checkText: { fontSize: 15, color: theme.text },
  foot: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.bg2 },
  error: { fontSize: 13, color: theme.red, marginBottom: 10, lineHeight: 19 },
  save: { minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.accent },
  saving: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  off: { opacity: 0.6 },
  saveText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
