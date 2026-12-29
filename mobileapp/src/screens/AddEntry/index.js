import { useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { accountLabelOf, availableOf, closedNote, DAY_CHOICES, dayChoices, directionSentence, fromAccounts, hasExtras, hasTitle, LOAN_OPTIONS, personOptions, REPAY_OPTIONS, saveLabel, TABS, toAccounts } from '../../entryLogic'
import { formatAmount } from '../../format'
import { Icon } from '../../kit'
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

const Label = ({ children, right }) => (
  <View style={st.labelRow}><Text style={st.label}>{children}</Text>{right ? <Text style={st.optional}>{right}</Text> : null}</View>
)

function Form({ entry, close }) {
  const { top, bottom } = useSafeAreaInsets()
  const { form, lists, busy, error, change, pickTab, pickKind, save, retry } = entry
  const [more, setMore] = useState(false)
  const { accounts, categories, people } = lists
  const type = form.tab === 'debt' ? form.kind : form.tab
  const ready = lists.status === 'ready'

  const sources = fromAccounts(accounts, form).map((a) => ({ value: a.publicId, label: a.name }))
  const targets = toAccounts(accounts, form).map((a) => ({ value: a.publicId, label: a.name }))
  const chosen = accounts.find((a) => a.publicId === form.accountId)
  const available = availableOf(chosen)
  const availableText = available === null ? undefined : `Available ${formatAmount(available)}`
  const cats = (categories[form.tab.toUpperCase()] || []).map((c) => ({ value: c.publicId, label: c.name }))
  const peopleOptions = personOptions(people, formatAmount)
  const person = people.find((p) => p.publicId === form.partyId)
  const names = { category: cats.find((c) => c.value === form.categoryId)?.label, party: person?.name }
  const note = type === 'debt' || type === 'repayment' ? closedNote(person, form.direction, form.amount, formatAmount) : ''
  const accountLabel = accountLabelOf(form)
  const days = dayChoices(new Date(), DAY_CHOICES)

  return (
    <KeyboardAvoidingView behavior="padding" style={[st.root, { paddingTop: top }]}>
      <View style={st.head}>
        <Text style={st.title}>New entry</Text>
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
            <Label>Direction</Label>
            <Chips label="Kind" value={form.kind} onPick={pickKind} options={[{ value: 'debt', label: 'New loan' }, { value: 'repayment', label: 'Repayment' }]} />
            <View style={st.gap} />
            <Chips label="Direction" value={form.direction} onPick={(direction) => change({ direction })} options={form.kind === 'debt' ? LOAN_OPTIONS : REPAY_OPTIONS} />
            <Text style={st.sentence}>{directionSentence(form.direction, person?.name, person?.netDebt)}</Text>
          </View>
        ) : null}

        {ready && accounts.length === 0 ? <Text style={st.sentence}>You have no accounts yet. Add one in Accounts on the web app, then come back.</Text> : null}

        {ready ? (
          <View>
            <Label>Amount</Label>
            <View style={st.amountBox}>
              <Text style={st.currency}>{symbol()}</Text>
              <TextInput style={st.amount} accessibilityLabel="Amount" keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.text3} value={form.amount} editable={!busy} onChangeText={(amount) => change({ amount })} />
            </View>

            {form.tab === 'debt' ? (
              <View>
                <Label>Person</Label>
                {peopleOptions.length === 0 ? (
                  <Text style={st.sentence}>You have no people yet. Add one in Loans on the web app, then come back.</Text>
                ) : (
                  <PickerSheet full title="Person" placeholder="Choose a person" value={form.partyId} options={peopleOptions} searchable={peopleOptions.length > 8} onChange={(partyId) => change({ partyId })} />
                )}
                {note ? <Text style={st.warn}>{note}</Text> : null}
              </View>
            ) : null}

            <Label>Date</Label>
            <PickerSheet full title="Date" value={form.daysAgo} options={days} onChange={(daysAgo) => change({ daysAgo })} />

            {form.tab === 'expense' || form.tab === 'income' ? (
              <View>
                <Label>Category</Label>
                <PickerSheet full title="Category" placeholder="Choose a category" value={form.categoryId} options={cats} searchable={cats.length > 8} onChange={(categoryId) => change({ categoryId })} />
              </View>
            ) : null}

            <Label right={form.tab === 'income' ? undefined : availableText}>{accountLabel}</Label>
            <PickerSheet full title={accountLabel} placeholder="Choose an account" value={form.accountId} options={sources} onChange={(accountId) => change({ accountId })} />

            {form.tab === 'transfer' ? (
              <View>
                <Label>To</Label>
                <PickerSheet full title="To" placeholder="Choose an account" value={form.toAccountId} options={targets} onChange={(toAccountId) => change({ toAccountId })} />
              </View>
            ) : null}

            {hasTitle(form) ? (
              <View>
                <Label right="Optional">What was this for?</Label>
                <TextInput style={st.input} accessibilityLabel="What was this for?" placeholder="e.g. Zomato dinner" placeholderTextColor={theme.text3} value={form.title} editable={!busy} maxLength={100} onChangeText={(title) => change({ title })} />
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
                    <Label>Notes</Label>
                    <TextInput style={[st.input, st.notes]} accessibilityLabel="Notes" multiline placeholder="Any specific details…" placeholderTextColor={theme.text3} value={form.notes} editable={!busy} maxLength={500} onChangeText={(notes) => change({ notes })} />
                    <Label>Tags</Label>
                    <TextInput style={st.input} accessibilityLabel="Tags" autoCapitalize="none" placeholder="food, travel, rent…" placeholderTextColor={theme.text3} value={form.tags} editable={!busy} onChangeText={(tags) => change({ tags })} />
                    <Label>Status</Label>
                    <Chips label="Status" value={form.pending ? 'pending' : 'done'} onPick={(v) => change({ pending: v === 'pending' })} options={[{ value: 'done', label: 'Completed' }, { value: 'pending', label: 'Pending' }]} />
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={[st.foot, { paddingBottom: 12 + bottom }]}>
        {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={saveLabel(form)} disabled={busy || !ready} onPress={() => save(names)} style={({ pressed }) => [st.save, (!ready || busy) && st.saveOff, pressed && st.pressed]}>
          {busy ? <View style={st.saving}><ActivityIndicator color="#fff" /><Text style={st.saveText}>Saving…</Text></View> : <Text style={st.saveText}>{saveLabel(form)}</Text>}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  )
}

// Opens from the + button. Mounted only while open, so every visit starts empty with fresh balances and people.
export default function AddEntry({ visible, onClose, onSaved }) {
  if (!visible) return null
  return <Open onClose={onClose} onSaved={onSaved} />
}

function Open({ onClose, onSaved }) {
  const entry = useAddEntry(onSaved)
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
