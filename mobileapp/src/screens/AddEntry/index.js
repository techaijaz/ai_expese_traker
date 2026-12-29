import { useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { accountLabelOf, availableOf, closedNote, DAY_CHOICES, dayChoices, directionSentence, fromAccounts, hasExtras, hasTitle, LOAN_OPTIONS, paysOut, personOptions, REPAY_OPTIONS, saveLabel, TABS, toAccounts } from '../../entryLogic'
import { alreadyMoved, availableForEdit, changedFields, formFromEntry, hasExtrasSaved, updateLabel, withOwn } from '../../editLogic'
import { formatAmount } from '../../format'
import { Icon } from '../../kit'
import DatePicker from '../../kit/DatePicker'
import { PickerSheet } from '../../kit/settings'
import { createStyles, theme } from '../../theme'
import useAddEntry from './useAddEntry'

const symbol = () => formatAmount(0, 0).replace(/[\d.,\s-]/g, '')

function Chips({ options, value, onPick, label }) {
  return (
    <View style={st.chips} accessibilityLabel={label}>
      {options.map((o) => (
        <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: o.value === value }} onPress={() => onPick(o.value)} style={({ pressed }) => [st.chip, o.value === value && st.chipOn, pressed && st.pressed]}>
          <Text style={[st.chipText, o.value === value && st.chipTextOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

const Label = ({ children, right, changed }) => (
  <View style={st.labelRow}>
    <Text style={st.label}>{children}</Text>
    <View style={st.labelRight}>{right ? <Text style={st.optional}>{right}</Text> : null}{changed ? <Text style={st.changedTag}>changed</Text> : null}</View>
  </View>
)

function Form({ entry, close }) {
  const { top, bottom } = useSafeAreaInsets()
  const { txn, form, lists, busy, error, change, pickTab, pickKind, save, retry } = entry
  const editing = Boolean(txn)
  const changes = editing ? changedFields(form, txn) : new Set()
  const [more, setMore] = useState(() => hasExtrasSaved(entry.txn)) // notes, tags or Pending already on the entry show at once
  const { accounts, categories, people } = lists
  const type = form.tab === 'debt' ? form.kind : form.tab
  const ready = lists.status === 'ready'

  const accountName = (a) => (a.inactive ? `${a.name} (inactive)` : a.name)
  const sources = fromAccounts(accounts, form).map((a) => ({ value: a.publicId, label: accountName(a) }))
  const targets = toAccounts(accounts, form).map((a) => ({ value: a.publicId, label: accountName(a) }))
  const chosen = accounts.find((a) => a.publicId === form.accountId)
  // editing: what this entry already took from the account is spendable again (the server counts it the same way)
  const available = editing ? availableForEdit(availableOf(chosen), txn, form.accountId) : availableOf(chosen)
  const availableText = available === null ? undefined : `Available ${formatAmount(available)}`
  // the entry's own category and person stay in the lists even if deleted since, so the person can switch back to them
  const was = editing ? formFromEntry(txn) : null
  const cats = withOwn((categories[form.tab.toUpperCase()] || []).map((c) => ({ value: c.publicId, label: c.name })), was && form.tab === was.tab ? was.categoryId : '', txn?.categoryId?.name)
  const peopleOptions = withOwn(personOptions(people, formatAmount), was ? was.partyId : '', txn?.partyId?.name)
  const person = people.find((p) => p.publicId === form.partyId)
  const names = { category: cats.find((c) => c.value === form.categoryId)?.label, party: person?.name }
  const note = type === 'debt' || type === 'repayment' ? closedNote(person, form.direction, form.amount, formatAmount, alreadyMoved(txn, form.partyId)) : ''
  const accountLabel = accountLabelOf(form)
  const days = dayChoices(new Date(), DAY_CHOICES)
  const buttonText = editing ? updateLabel(form, txn) : saveLabel(form)

  return (
    <KeyboardAvoidingView behavior="padding" style={[st.root, { paddingTop: top }]}>
      <View style={st.head}>
        <Text style={st.title}>{editing ? 'Edit entry' : 'New entry'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" disabled={busy} onPress={close} hitSlop={10} style={({ pressed }) => [st.x, pressed && st.pressed]}><Icon name="X" size={22} color={theme.text} /></Pressable>
      </View>
      <View style={st.tabs} pointerEvents={busy ? 'none' : 'auto'}>
        {TABS.map(([key, label]) => (
          <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: form.tab === key }} onPress={() => pickTab(key)} style={({ pressed }) => [st.tab, form.tab === key && st.tabOn, pressed && st.pressed]}>
            <Text style={[st.tabText, form.tab === key && st.tabTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={st.scroll} contentContainerStyle={st.body} keyboardShouldPersistTaps="handled" pointerEvents={busy ? 'none' : 'auto'}>
        {lists.status === 'failed' ? (
          <View style={st.failed}>
            <Text style={st.failedText}>Could not load your accounts and categories.</Text>
            <Pressable accessibilityRole="button" onPress={retry} style={({ pressed }) => [st.retry, pressed && st.pressed]}><Text style={st.retryText}>Try again</Text></Pressable>
          </View>
        ) : null}
        {lists.status === 'loading' ? <View accessibilityLabel="Loading" style={st.loading} /> : null}

        {ready && form.tab === 'debt' ? (
          <View>
            <Label changed={changes.has('direction') || changes.has('type')}>Direction</Label>
            <Chips label="Kind" value={form.kind} onPick={pickKind} options={[{ value: 'debt', label: 'New loan' }, { value: 'repayment', label: 'Repayment' }]} />
            <View style={st.gap} />
            <Chips label="Direction" value={form.direction} onPick={(direction) => change({ direction })} options={form.kind === 'debt' ? LOAN_OPTIONS : REPAY_OPTIONS} />
            <Text style={st.sentence}>{directionSentence(form.direction, person?.name, person?.netDebt)}</Text>
          </View>
        ) : null}

        {ready && accounts.length === 0 ? <Text style={st.sentence}>You have no accounts yet. Add one in Accounts, then come back.</Text> : null}

        {ready ? (
          <View>
            <Label changed={changes.has('amount')}>Amount</Label>
            <View style={[st.amountBox, changes.has('amount') && st.changedBox]}>
              <Text style={st.currency}>{symbol()}</Text>
              <TextInput style={st.amount} accessibilityLabel="Amount" keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.text3} value={form.amount} editable={!busy} onChangeText={(amount) => change({ amount })} />
            </View>

            {form.tab === 'debt' ? (
              <View>
                <Label changed={changes.has('person')}>Person</Label>
                {peopleOptions.length === 0 ? (
                  <Text style={st.sentence}>You have no people yet. Add one in Loans on the web app, then come back.</Text>
                ) : (
                  <PickerSheet full changed={changes.has('person')} title="Person" placeholder="Choose a person" value={form.partyId} options={peopleOptions} searchable={peopleOptions.length > 8} onChange={(partyId) => change({ partyId })} />
                )}
                {note ? <Text style={st.warn}>{note}</Text> : null}
              </View>
            ) : null}

            <Label changed={changes.has('date')}>Date</Label>
            {editing ? (
              <DatePicker value={form.date} disabled={busy} changed={changes.has('date')} onChange={(date) => change({ date })} />
            ) : (
              <PickerSheet full title="Date" value={form.daysAgo} options={days} onChange={(daysAgo) => change({ daysAgo })} />
            )}

            {form.tab === 'expense' || form.tab === 'income' ? (
              <View>
                <Label changed={changes.has('category')}>Category</Label>
                <PickerSheet full changed={changes.has('category')} title="Category" placeholder="Choose a category" value={form.categoryId} options={cats} searchable={cats.length > 8} onChange={(categoryId) => change({ categoryId })} />
              </View>
            ) : null}

            <Label changed={changes.has('account')} right={form.tab === 'income' || (editing && form.tab !== 'transfer' && !paysOut(form)) ? undefined : availableText}>{accountLabel}</Label>
            <PickerSheet full changed={changes.has('account')} title={accountLabel} placeholder="Choose an account" value={form.accountId} options={sources} onChange={(accountId) => change({ accountId })} />

            {form.tab === 'transfer' ? (
              <View>
                <Label changed={changes.has('to')}>To</Label>
                <PickerSheet full changed={changes.has('to')} title="To" placeholder="Choose an account" value={form.toAccountId} options={targets} onChange={(toAccountId) => change({ toAccountId })} />
              </View>
            ) : null}

            {hasTitle(form) ? (
              <View>
                <Label changed={changes.has('title')} right="Optional">What was this for?</Label>
                <TextInput style={[st.input, changes.has('title') && st.changedBox]} accessibilityLabel="What was this for?" placeholder="e.g. Zomato dinner" placeholderTextColor={theme.text3} value={form.title} editable={!busy} maxLength={100} onChangeText={(title) => change({ title })} />
              </View>
            ) : null}

            {hasExtras(form) ? (
              <View>
                <Pressable accessibilityRole="button" onPress={() => setMore(!more)} style={({ pressed }) => [st.moreBtn, pressed && st.pressed]}>
                  <Icon name={more ? 'ChevronDown' : 'ChevronRight'} size={18} color={theme.accent} />
                  <Text style={st.moreText}>{more ? 'Hide extra details' : 'Add notes, tags or status'}</Text>
                </Pressable>
                {more ? (
                  <View>
                    <Label changed={changes.has('notes')}>Notes</Label>
                    <TextInput style={[st.input, st.notes, changes.has('notes') && st.changedBox]} accessibilityLabel="Notes" multiline placeholder="Any specific details…" placeholderTextColor={theme.text3} value={form.notes} editable={!busy} maxLength={500} onChangeText={(notes) => change({ notes })} />
                    <Label changed={changes.has('tags')}>Tags</Label>
                    <TextInput style={[st.input, changes.has('tags') && st.changedBox]} accessibilityLabel="Tags" autoCapitalize="none" placeholder="food, travel, rent…" placeholderTextColor={theme.text3} value={form.tags} editable={!busy} onChangeText={(tags) => change({ tags })} />
                    <Label changed={changes.has('pending')}>Status</Label>
                    <Chips label="Status" value={form.pending ? 'pending' : 'done'} onPick={(v) => change({ pending: v === 'pending' })} options={[{ value: 'done', label: 'Completed' }, { value: 'pending', label: 'Pending' }]} />
                  </View>
                ) : null}
              </View>
            ) : null}
            {editing ? <Text style={st.sentence}>{hasTitle(form) ? 'Only what you change is sent, so notes, tags and the exact time stay as they were.' : 'The title stays as it is; the person and direction are kept.'}</Text> : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={[st.foot, { paddingBottom: 12 + bottom }]}>
        {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={buttonText} disabled={busy || !ready || (editing && !changes.size)} onPress={() => save(names)} style={({ pressed }) => [st.save, (!ready || busy || (editing && !changes.size)) && st.saveOff, pressed && st.pressed]}>
          {busy ? <View style={st.saving}><ActivityIndicator color="#fff" /><Text style={st.saveText}>Saving…</Text></View> : <Text style={st.saveText}>{buttonText}</Text>}
        </Pressable>
        {editing ? (
          <Pressable accessibilityRole="button" disabled={busy} onPress={close} style={({ pressed }) => [st.cancel, pressed && st.pressed]}><Text style={st.cancelText}>Cancel</Text></Pressable>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  )
}

// Opens from the + button. Mounted only while open, so every visit starts empty with fresh balances and people.
// With `entry` (a saved transaction) it is the Edit form for that entry instead.
export default function AddEntry({ visible, onClose, onSaved, entry }) {
  if (!visible) return null
  return <Open key={entry?.publicId || entry?.id || 'new'} onClose={onClose} onSaved={onSaved} txn={entry || null} />
}

function Open({ onClose, onSaved, txn }) {
  const entry = useAddEntry(onSaved, txn)
  const close = () => { if (!entry.busy) onClose() } // a save in flight must finish and be reported first: X and Android back both come here
  return (
    <Modal visible animationType="slide" onRequestClose={close} statusBarTranslucent>
      <SafeAreaProvider>
        <Form entry={entry} close={close} />
      </SafeAreaProvider>
    </Modal>
  )
}

const st = createStyles((theme) => ({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { fontSize: 22, fontWeight: '700', color: theme.text },
  x: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.bg3 },
  tabs: { flexDirection: 'row', marginHorizontal: 20, padding: 4, borderRadius: theme.radius.pill, backgroundColor: theme.bg3 },
  tab: { flex: 1, minHeight: 40, borderRadius: theme.radius.pill, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: theme.accent },
  tabText: { fontSize: 14, fontWeight: '700', color: theme.text2 },
  tabTextOn: { color: '#fff' },
  scroll: { flex: 1 },
  body: { paddingHorizontal: 20, paddingBottom: 24 },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 16, marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '700', color: theme.text },
  optional: { fontSize: 12, color: theme.text3 },
  labelRight: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  changedTag: { fontSize: 12, fontWeight: '700', color: theme.accent },
  changedBox: { borderColor: theme.accent },
  cancel: { minHeight: 48, marginTop: 8, borderWidth: 1, borderColor: theme.border, borderRadius: theme.radius.pill, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 15, fontWeight: '700', color: theme.text },
  amountBox: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2 },
  currency: { fontSize: 26, fontWeight: '700', color: theme.text3 },
  amount: { flex: 1, fontSize: 30, fontWeight: '700', color: theme.text, paddingVertical: 8 },
  input: { minHeight: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2, fontSize: 16, color: theme.text },
  notes: { minHeight: 88, paddingTop: 12, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  days: { gap: 8, paddingRight: 8 },
  gap: { height: 8 },
  chip: { minHeight: 40, justifyContent: 'center', borderWidth: 1, borderColor: theme.border, borderRadius: theme.radius.pill, paddingHorizontal: 16, backgroundColor: theme.bg2 },
  chipOn: { backgroundColor: theme.accent, borderColor: 'transparent' },
  chipText: { fontSize: 14, fontWeight: '700', color: theme.text },
  chipTextOn: { color: '#fff' },
  sentence: { marginTop: 10, fontSize: 13, color: theme.text2, lineHeight: 19 },
  warn: { marginTop: 10, fontSize: 13, color: theme.red, lineHeight: 19 },
  moreBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48, marginTop: 8 },
  moreText: { fontSize: 14, fontWeight: '700', color: theme.accent },
  foot: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.border, backgroundColor: theme.bg2 },
  error: { fontSize: 13, color: theme.red, marginBottom: 10, lineHeight: 19 },
  save: { minHeight: 52, borderRadius: theme.radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.accent },
  saving: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  saveOff: { opacity: 0.6 },
  saveText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  failed: { paddingVertical: 24 },
  failedText: { fontSize: 14, color: theme.text2 },
  retry: { alignSelf: 'flex-start', marginTop: 10, borderWidth: 1, borderColor: theme.border, borderRadius: theme.radius.pill, paddingHorizontal: 16, paddingVertical: 10 },
  retryText: { fontSize: 14, fontWeight: '700', color: theme.text },
  loading: { marginTop: 24, height: 160, borderRadius: 16, backgroundColor: theme.bg3 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
