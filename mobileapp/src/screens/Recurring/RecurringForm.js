import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native'
import { fromAccounts, toAccounts, withPublicIds } from '../../entryLogic'
import DatePicker from '../../kit/DatePicker'
import Sheet from '../../kit/Sheet'
import { PickerSheet } from '../../kit/settings'
import { categoryItems, emptyForm, failure, FREQUENCIES, formAccounts, formFrom, patchForm, saveRequest, settleForm, TYPES, unchanged, validate } from '../../recurringLogic'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { runAction } from '../Accounts/runAction'

const HOW = [['auto', 'On its own', 'Added on the day, from the account above.'], ['manual', 'I mark it myself', 'Shows as due until you mark it.']]

// Add a repeating payment, or edit one. The accounts and categories load when the sheet opens.
export default function RecurringForm({ visible, rule, onClose, onSaved }) {
  const [form, setForm] = useState(() => emptyForm([]))
  const [lists, setLists] = useState({ status: 'loading', raw: [], categories: {} })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const pressed = useRef(false)

  useEffect(() => {
    if (!visible) return undefined
    let cancelled = false
    Promise.resolve().then(() => { if (!cancelled) { setLists({ status: 'loading', raw: [], categories: {} }); setError('') } })
    Promise.all([api.request('GET', '/accounts'), api.request('GET', '/categories')])
      .then(([accounts, categories]) => {
        if (cancelled) return
        const raw = withPublicIds(accounts)
        const list = formAccounts(raw, rule)
        setLists({ status: 'ready', raw, categories: categories?.grouped || categories || {} })
        setForm(rule ? formFrom(rule) : settleForm(emptyForm([]), list))
      })
      .catch(() => { if (!cancelled) setLists({ status: 'failed', raw: [], categories: {} }) })
    return () => { cancelled = true }
  }, [visible, rule, attempt])

  // the rule's own accounts stay choosable (the To one only while it is a transfer)
  const accounts = formAccounts(lists.raw, rule, form.type)
  const set = (patch) => setForm((f) => patchForm(f, patch, formAccounts(lists.raw, rule, patch.type || f.type)))
  const isTransfer = form.type === 'TRANSFER'
  const problem = validate(form, rule)
  const nothing = rule && !problem && unchanged(form, rule)
  const asForm = { tab: form.type.toLowerCase(), accountId: form.accountId }
  const pick = (list) => list.map((a) => ({ value: a.publicId, label: a.name }))
  const categories = categoryItems(lists.categories, form.type, rule)

  const save = async () => {
    if (pressed.current || problem) return
    if (nothing) return onClose()
    pressed.current = true
    setBusy(true)
    setError('')
    // a new rule saved twice would be two rules, so only an edit may be tried again
    const result = await runAction(saveRequest(form, rule), Boolean(rule), 'Recurring')
    pressed.current = false
    setBusy(false)
    if (result.ok) onSaved()
    else setError(result.message || failure({}, Boolean(rule)))
  }

  const ready = lists.status === 'ready'
  return (
    <Sheet visible={visible} onClose={onClose} label={rule ? 'edit repeating payment' : 'add repeating payment'} busy={busy}
      footer={<Pressable accessibilityRole="button" disabled={busy || !ready || Boolean(problem)} onPress={save} style={({ pressed: p }) => [st.go, (busy || !ready || problem) && st.off, p && st.pressed]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={st.goText}>{rule ? 'Save' : 'Add'}</Text>}</Pressable>}>
      <Text style={st.title}>{rule ? 'Edit repeating payment' : 'Add repeating payment'}</Text>
      {lists.status === 'loading' && <View accessibilityLabel="Loading" style={st.loading} />}
      {lists.status === 'failed' && (
        <View>
          <Text style={st.error}>Could not load your accounts and categories.</Text>
          <Pressable accessibilityRole="button" onPress={() => setAttempt((n) => n + 1)} style={({ pressed: p }) => [st.retry, p && st.pressed]}><Text style={st.retryText}>Try again</Text></Pressable>
        </View>
      )}
      {ready && (
        <>
          <View style={st.seg} accessibilityRole="tablist">
            {Object.entries(TYPES).map(([type, label]) => (
              <Pressable key={type} accessibilityRole="tab" accessibilityState={{ selected: form.type === type }} disabled={busy} onPress={() => set({ type, categoryId: '' })} style={[st.segItem, form.type === type && st.segOn]}>
                <Text style={[st.segText, form.type === type && st.segTextOn]}>{label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={st.label}>Name</Text>
          <TextInput style={st.input} accessibilityLabel="Name" maxLength={100} placeholder="Rent, salary, SIP…" placeholderTextColor={theme.text3} value={form.title} editable={!busy} onChangeText={(title) => set({ title })} />
          <Text style={st.label}>Amount</Text>
          <TextInput style={st.input} accessibilityLabel="Amount" keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.text3} value={form.amount} editable={!busy} onChangeText={(amount) => set({ amount })} />

          <Text style={st.label}>{form.type === 'INCOME' ? 'Into account' : 'From account'}</Text>
          <PickerSheet full title="Account" placeholder="Choose an account" value={form.accountId} options={pick(fromAccounts(accounts, asForm))} onChange={(accountId) => set({ accountId })} />
          {isTransfer && (
            <>
              <Text style={st.label}>To account</Text>
              <PickerSheet full title="To account" placeholder="Choose an account" value={form.toAccountId} options={pick(toAccounts(accounts, asForm))} onChange={(toAccountId) => set({ toAccountId })} />
            </>
          )}
          <Text style={st.label}>{isTransfer ? 'Category (optional)' : 'Category'}</Text>
          <PickerSheet full searchable title="Category" placeholder="Choose a category" value={isTransfer && !form.categoryId ? 'none' : form.categoryId}
            options={isTransfer ? [{ value: 'none', label: 'None' }, ...categories] : categories} onChange={(v) => set({ categoryId: v === 'none' ? '' : v })} />

          <Text style={st.label}>Repeats</Text>
          <PickerSheet full title="Repeats" value={form.frequency} options={FREQUENCIES.map(([value, label]) => ({ value, label }))} onChange={(frequency) => set({ frequency })} />
          <Text style={st.label}>{rule ? 'Next date' : 'Starts on'}</Text>
          <DatePicker title={rule ? 'Next date' : 'Starts on'} value={form.date} disabled={busy} onChange={(date) => set({ date })} />

          <Text style={st.label}>How it is added</Text>
          {HOW.map(([value, name, hint]) => (
            <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected: form.entryType === value }} disabled={busy} onPress={() => set({ entryType: value })} style={[st.how, form.entryType === value && st.howOn]}>
              <View style={[st.dot, form.entryType === value && st.dotOn]} />
              <View style={st.howText}><Text style={st.howName}>{name}</Text><Text style={st.howHint}>{hint}</Text></View>
            </Pressable>
          ))}

          <Text style={st.label}>Notes <Text style={st.optional}>(optional)</Text></Text>
          <TextInput style={[st.input, st.notes]} accessibilityLabel="Notes" multiline maxLength={250} value={form.notes} editable={!busy} onChangeText={(notes) => set({ notes })} />
          {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
          {!error && (form.title || form.amount) && problem ? <Text style={st.hint}>{problem}</Text> : null}
        </>
      )}
    </Sheet>
  )
}

const st = createStyles((theme) => ({
  title: { fontSize: 20, fontWeight: '700', color: theme.text },
  label: { fontSize: 14, fontWeight: '700', color: theme.text, marginTop: 16, marginBottom: 6 },
  optional: { fontWeight: '400', color: theme.text3, fontSize: 12 },
  loading: { height: 120, borderRadius: 16, backgroundColor: theme.bg3, marginTop: 12 },
  seg: { flexDirection: 'row', gap: 4, backgroundColor: theme.bg3, borderRadius: 999, padding: 4, marginTop: 12 },
  segItem: { flex: 1, minHeight: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: theme.bg2 },
  segText: { fontSize: 14, fontWeight: '600', color: theme.text3 },
  segTextOn: { color: theme.text },
  input: { minHeight: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2, fontSize: 16, color: theme.text },
  notes: { minHeight: 80, paddingTop: 12, textAlignVertical: 'top' },
  how: { flexDirection: 'row', gap: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 16, padding: 12, marginTop: 8 },
  howOn: { borderColor: theme.accent },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: theme.text3, marginTop: 2 },
  dotOn: { borderColor: theme.accent, backgroundColor: theme.accent },
  howText: { flex: 1 },
  howName: { fontSize: 15, fontWeight: '700', color: theme.text },
  howHint: { fontSize: 13, color: theme.text3 },
  error: { fontSize: 14, color: theme.red, marginTop: 12 },
  hint: { fontSize: 13, color: theme.red, marginTop: 10 },
  retry: { minHeight: 44, marginTop: 10, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  retryText: { fontSize: 15, fontWeight: '700', color: theme.text },
  go: { minHeight: 52, marginTop: 12, borderRadius: 999, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  goText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] }
}))
