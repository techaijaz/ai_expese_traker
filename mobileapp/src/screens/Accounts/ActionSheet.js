import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native'
import { balanceView, deleteLines, deleteRequest, menuFor, MOVES, moveChoices, moveRequest, moveStart, nameOf, nextDueDate, owedOn, recurringUsing } from '../../accountsLogic'
import { formatAmount } from '../../format'
import Sheet from '../../kit/Sheet'
import { PickerSheet } from '../../kit/settings'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { runAction, toast } from './runAction'
import { SoonButton } from './Soon'

const symbol = () => formatAmount(0, 0).replace(/[\d.,\s-]/g, '')

// One sheet for every action that needs a form: the ⋯ menu, a move, a balance and a delete (the menu leads to the delete).
// Mounted only while open and keyed by account and action, so a refresh behind it cannot overwrite what was typed.
export default function ActionSheet({ act, accounts, onClose, onPick, onDone }) {
  const { kind, account } = act
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const guard = useRef(false)

  const submit = async (request, done, repeatable) => {
    if (guard.current || !request) return
    guard.current = true
    setBusy(true)
    setError('')
    const result = await runAction(request, repeatable)
    guard.current = false
    setBusy(false)
    if (!result.ok) return setError(result.message)
    toast(done)
    onDone()
  }

  const footer = (label, disabled, onPress, danger) => (
    <View style={st.foot}>
      {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy || disabled} onPress={onPress} style={({ pressed }) => [st.go, danger && st.goDanger, (busy || disabled) && st.off, pressed && st.pressed]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={st.goText}>{label}</Text>}
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={onClose} style={({ pressed }) => [st.out, pressed && st.pressed]}><Text style={st.outText}>{danger ? 'Keep it' : 'Cancel'}</Text></Pressable>
    </View>
  )

  if (kind === 'menu') {
    return (
      <Sheet visible onClose={onClose} label="menu">
        <Text style={st.title}>{nameOf(account)}</Text>
        {menuFor(account).map(([key, label]) => (
          key === 'edit' ? (
            <View key={key} style={[st.item, st.soonRow]}><SoonButton label={label} /></View>
          ) : (
            <Pressable key={key} accessibilityRole="button" onPress={() => onPick(key)} style={({ pressed }) => [st.item, pressed && st.pressed]}>
              <Text style={[st.itemText, key === 'delete' && { color: theme.red }]}>{label}</Text>
            </Pressable>
          )
        ))}
      </Sheet>
    )
  }
  if (kind === 'delete') return <DeleteBody {...{ account, busy, error, submit, footer, onClose }} />
  if (kind === 'balance') return <BalanceBody {...{ account, busy, submit, footer, onClose }} />
  return <MoveBody {...{ kind, account, accounts, busy, submit, footer, onClose }} />
}

function MoveBody({ kind, account, accounts, busy, submit, footer, onClose }) {
  const info = MOVES[kind]
  const choices = moveChoices(accounts, account, kind)
  const [start] = useState(() => moveStart(accounts, account, kind))
  const [other, setOther] = useState(start.other)
  const [amount, setAmount] = useState(start.amount)
  const request = moveRequest(kind, account, other, amount)
  const name = nameOf(account)
  const title = kind === 'transfer' ? `Transfer from ${name}` : kind === 'pay' ? `Pay ${name} bill` : `Add money to ${name}`
  const due = owedOn(account)
  const sub = kind === 'transfer' ? `Available ${formatAmount(account.balance)}` : kind === 'pay' && due ? `Due ${formatAmount(due)}${account.dueDay ? ` · Pay by ${nextDueDate(account.dueDay)}` : ''}` : ''
  if (!choices.length) {
    return (
      <Sheet visible onClose={onClose} label="move">
        <Text style={st.title}>{title}</Text>
        <Text style={st.note}>There is no other account to use. Add one first.</Text>
        <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [st.out, pressed && st.pressed]}><Text style={st.outText}>Back</Text></Pressable>
      </Sheet>
    )
  }
  const options = choices.map((a) => ({ value: a.publicId, label: `${a.type === 'CASH' ? 'Cash' : a.name} (${formatAmount(a.balance)})` }))
  return (
    <Sheet visible busy={busy} onClose={onClose} label={info.label} footer={footer(info.submit || info.label, !request, () => submit(request, info.done, false))}>
      <Text style={st.title}>{title}</Text>
      {sub ? <Text style={st.sub}>{sub}</Text> : null}
      <Text style={st.label}>{info.pick}</Text>
      <PickerSheet full title={info.pick} value={other} options={options} searchable={options.length > 8} disabled={busy} onChange={setOther} />
      <Text style={st.label}>Amount</Text>
      <View style={st.money}><Text style={st.currency}>{symbol()}</Text><TextInput style={st.moneyInput} accessibilityLabel="Amount" keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.text3} value={amount} editable={!busy} onChangeText={setAmount} /></View>
      {kind === 'pay' ? <Text style={st.note}>Saved as a transfer to the card. It is not counted as spending again.</Text> : null}
    </Sheet>
  )
}

function BalanceBody({ account, busy, submit, footer, onClose }) {
  const investment = account.type === 'INVESTMENT'
  const card = account.type === 'CREDIT_CARD'
  const [text, setText] = useState(() => balanceView(account, '', formatAmount).start)
  const view = balanceView(account, text, formatAmount)
  const label = investment ? 'What is it worth today?' : card ? 'How much do you owe today?' : 'What does it show today?'
  return (
    <Sheet visible busy={busy} onClose={onClose} label="balance" footer={footer('Save', !view.request, () => submit(view.request, view.done, true))}>
      <Text style={st.title}>{investment ? 'Update value' : 'Correct balance'}</Text>
      <Text style={st.sub}>{nameOf(account)}</Text>
      <Text style={st.label}>{label}</Text>
      <View style={st.money}><Text style={st.currency}>{symbol()}</Text><TextInput style={st.moneyInput} accessibilityLabel={label} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.text3} value={text} editable={!busy} onChangeText={setText} /></View>
      <Text style={st.note}>{view.hint}</Text>
    </Sheet>
  )
}

function DeleteBody({ account, busy, submit, footer, onClose }) {
  const [typed, setTyped] = useState('')
  const [recurring, setRecurring] = useState(null) // null: not known, so the line is left out
  useEffect(() => {
    let cancelled = false
    api.request('GET', '/recurring').then((tasks) => !cancelled && setRecurring(recurringUsing(tasks, account))).catch(() => {})
    return () => { cancelled = true }
  }, [account])
  const ok = typed.trim().toUpperCase() === 'DELETE'
  return (
    <Sheet visible busy={busy} onClose={onClose} label="delete" footer={footer('Delete account', !ok, () => submit(deleteRequest(account), `${nameOf(account)} deleted`, true), true)}>
      <Text style={st.title}>{`Delete ${nameOf(account)}?`}</Text>
      {deleteLines(account, formatAmount, recurring).map((l) => <Text key={l} style={st.note}>{l}</Text>)}
      <Text style={st.label}>Type DELETE to confirm</Text>
      <TextInput style={st.input} accessibilityLabel="Type DELETE to confirm" autoCapitalize="characters" autoCorrect={false} value={typed} editable={!busy} onChangeText={setTyped} />
    </Sheet>
  )
}

const st = createStyles((theme) => ({
  title: { fontSize: 20, fontWeight: '700', color: theme.text, marginBottom: 2 },
  sub: { fontSize: 13, color: theme.text3, marginBottom: 4 },
  label: { fontSize: 14, fontWeight: '700', color: theme.text, marginTop: 14, marginBottom: 6 },
  input: { minHeight: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2, fontSize: 20, fontWeight: '700', color: theme.text },
  money: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 60, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2 },
  currency: { fontSize: 24, fontWeight: '700', color: theme.text3 },
  moneyInput: { flex: 1, fontSize: 26, fontWeight: '700', color: theme.text, paddingVertical: 8 },
  note: { fontSize: 13, color: theme.text2, lineHeight: 19, marginTop: 10 },
  item: { minHeight: 52, justifyContent: 'center', borderTopWidth: 1, borderTopColor: theme.border },
  soonRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: 0.7 },
  itemText: { fontSize: 16, fontWeight: '600', color: theme.text },
  foot: { paddingTop: 12 },
  error: { fontSize: 13, color: theme.red, marginBottom: 10, lineHeight: 19 },
  go: { minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.accent },
  goDanger: { backgroundColor: theme.red },
  goText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  off: { opacity: 0.5 },
  out: { minHeight: 48, marginTop: 8, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  outText: { fontSize: 15, fontWeight: '700', color: theme.text },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
