import { useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { formatAmount } from '../../format'
import { Icon } from '../../kit'
import { PickerSheet } from '../../kit/settings'
import { ago, categoryOptions, effectText, noAccountText, smsView } from '../../notifyLogic'
import { createStyles, theme } from '../../theme'

// One bank SMS: what it says, the account it belongs to, and Add / Ignore. "Full SMS" shows the text itself,
// so the person can check that it was read correctly.
export default function NotifySmsCard({ notification, grouped, busy, problem, onSettle, onAccounts, onRemove }) {
  const { sms } = notification
  const view = smsView(sms)
  const [categoryId, setCategoryId] = useState('')
  const [full, setFull] = useState(false)
  const pending = sms.status === 'PENDING'
  const tail = sms.last4 ? ` ••${sms.last4}` : ''
  const sign = sms.target ? '' : sms.type === 'expense' ? '-' : '+'
  const tone = sms.target ? theme.text : sms.type === 'expense' ? theme.red : theme.green

  return (
    <View style={[st.card, pending && st.waiting]}>
      <View style={st.top}>
        <View style={st.main}>
          <Text style={st.merchant} numberOfLines={2}>{sms.merchant}</Text>
          <Text style={st.sub}>{ago(sms.receivedAt)}{!sms.account && sms.last4 ? `, ${sms.bank ?? ''}${tail}` : ''}</Text>
        </View>
        <Text style={[st.amount, { color: tone }]}>{sign}{formatAmount(sms.amount)}</Text>
        {!pending ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${notification.title}`} disabled={busy} onPress={onRemove} style={[st.remove, busy && st.dim]}><Icon name="X" size={17} color={theme.text3} /></Pressable>
        ) : null}
      </View>

      {view.state === 'added' ? (
        <View style={st.result}><Icon name="Check" size={14} color={theme.green} /><Text style={st.added}>Added{sms.account ? ` to ${sms.account.name}${tail}` : ''}</Text></View>
      ) : null}
      {view.state === 'ignored' ? <Text style={st.ignored}>Ignored</Text> : null}

      {pending && sms.account ? (
        <>
          <View style={st.account}>
            <Text style={st.accountName} numberOfLines={1}>{sms.account.name}{tail}{sms.target ? ` → ${sms.target.name}` : ''}</Text>
            <Text style={st.accountKind}>{sms.target ? 'Transfer' : sms.account.type === 'CREDIT_CARD' ? 'Credit card' : 'Bank'}</Text>
          </View>
          {view.showCategory ? (
            <View style={st.field}>
              <PickerSheet full title="Category" value={categoryId} placeholder="Category (optional)" options={[{ value: '', label: 'No category' }, ...categoryOptions(grouped, sms.type)]} onChange={setCategoryId} disabled={busy} />
            </View>
          ) : null}
          {sms.gullakMissing ? <Text style={st.hint}>Add an Investment account named Gullak in Accounts, and the next one is booked as a transfer, not spending.</Text> : null}
          {view.state === 'inactive' ? <Text style={st.hint}>{sms.account.name} is inactive. Turn it on in Accounts to add this.</Text> : <Text style={st.hint}>{effectText(sms, formatAmount)}</Text>}
        </>
      ) : null}

      {pending && !sms.account ? (
        <Text style={st.hint}>
          {noAccountText(sms)}
          {sms.last4 ? ' ' : ''}
          {sms.last4 ? <Text style={st.link} onPress={onAccounts} accessibilityRole="link">Open Accounts</Text> : null}
        </Text>
      ) : null}

      {problem && pending ? <Text accessibilityRole="alert" style={st.problem}>{problem}</Text> : null}

      {pending ? (
        <View style={st.buttons}>
          {view.canAdd ? (
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => onSettle('approve', categoryId)} style={[st.add, busy && st.dim]}>
              {busy ? <ActivityIndicator size="small" color="#fff" /> : <Icon name="Check" size={16} color="#fff" />}
              <Text style={st.addText}>{view.addLabel}</Text>
            </Pressable>
          ) : <View style={st.grow} />}
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => onSettle('reject')} style={[st.ignore, busy && st.dim]}><Text style={st.ignoreText}>Ignore</Text></Pressable>
        </View>
      ) : null}

      <Pressable accessibilityRole="button" accessibilityState={{ expanded: full }} onPress={() => setFull((v) => !v)} style={st.fullButton}>
        <Icon name={full ? 'ChevronDown' : 'ChevronRight'} size={14} color={theme.text3} />
        <Text style={st.fullLabel}>Full SMS</Text>
      </Pressable>
      {full ? <Text selectable style={st.fullText}>{sms.smsContent}</Text> : null}
    </View>
  )
}

const st = createStyles((theme) => ({
  card: { paddingVertical: 14, paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: theme.border },
  waiting: { backgroundColor: theme.bg3, paddingHorizontal: 12, borderRadius: 14, marginVertical: 6, borderBottomWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  main: { flex: 1, minWidth: 0 },
  merchant: { fontSize: 14, fontWeight: '700', color: theme.text },
  sub: { fontSize: 12, color: theme.text3, marginTop: 2 },
  amount: { fontSize: 17, fontWeight: '800' },
  remove: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  dim: { opacity: 0.45 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  added: { fontSize: 13, fontWeight: '700', color: theme.green },
  ignored: { fontSize: 13, color: theme.text3, marginTop: 8 },
  account: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: theme.bg2 },
  accountName: { flex: 1, fontSize: 13, fontWeight: '700', color: theme.text },
  accountKind: { fontSize: 12, color: theme.text2 },
  field: { marginTop: 8 },
  hint: { fontSize: 12, color: theme.text2, marginTop: 8, lineHeight: 17 },
  link: { color: theme.link, fontWeight: '700', textDecorationLine: 'underline' },
  problem: { marginTop: 10, padding: 10, borderRadius: 10, backgroundColor: theme.redBg, color: theme.red, fontSize: 12.5 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 12 },
  grow: { flex: 1 },
  add: { flex: 1, height: 44, borderRadius: 12, backgroundColor: theme.accent, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  addText: { color: '#fff', fontWeight: '700' },
  ignore: { height: 44, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2, alignItems: 'center', justifyContent: 'center' },
  ignoreText: { color: theme.text, fontWeight: '600' },
  fullButton: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, paddingVertical: 8 },
  fullLabel: { fontSize: 12, color: theme.text3 },
  fullText: { fontSize: 12, color: theme.text, backgroundColor: theme.bg2, padding: 10, borderRadius: 10, lineHeight: 18 }
}))
