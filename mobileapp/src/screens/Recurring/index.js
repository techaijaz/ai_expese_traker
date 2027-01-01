import { useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { formatAmount } from '../../format'
import { Row } from '../../kit'
import { ICONS } from '../../kit/icons'
import { doneWord, monthTotals, payKey, rowView, sectionsOf, whenText } from '../../recurringLogic'
import { createStyles, theme } from '../../theme'
import RecurringForm from './RecurringForm'
import RecurringSheet from './RecurringSheet'
import useRecurring, { usePay } from './useRecurring'

function Tile({ label, value, tone, wide }) {
  return (
    <View style={[st.tile, wide && st.wide]}>
      <Text style={st.tileLabel}>{label}</Text>
      <Text style={[st.tileValue, tone && { color: theme[tone] }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  )
}

export default function Recurring() {
  const data = useRecurring()
  const pay = usePay()
  const [openId, setOpenId] = useState(null)
  const [form, setForm] = useState(null) // null: closed, 'new', or the rule being edited
  const known = Array.isArray(data.rules)
  const rules = known ? data.rules : []
  const { waiting, upcoming, paused } = sectionsOf(rules)
  const totals = monthTotals(rules)
  const opened = rules.find((r) => r.publicId === openId)

  const section = (title, list, withButton) => list.length > 0 && (
    <View style={st.card} key={title}>
      <Text style={st.headTitle}>{title}</Text>
      {list.map((r, i) => {
        const v = rowView(r, formatAmount)
        const busy = pay.busyId === payKey(r)
        const error = pay.errors[payKey(r)]
        return (
          <View key={r.publicId}>
          <Row first={i === 0} mark={ICONS[v.icon] ? v.icon : 'RefreshCcw'} tone={v.late ? 'late' : 'soon'} title={v.title} onPress={() => setOpenId(r.publicId)}
            right={<View style={st.right}><Text style={[st.rightMain, v.income && { color: theme.green }]}>{v.amountText}</Text><Text style={[st.rightWhen, v.late && { color: theme.red }]}>{v.when}</Text></View>}>
            <Text style={st.line} numberOfLines={1}>{v.line}</Text>
          </Row>
          {withButton && (
            <View style={st.actions}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${doneWord(r)}: ${r.title}`} disabled={busy} onPress={() => pay.pay(r)} style={({ pressed }) => [st.act, busy && st.off, pressed && st.pressed]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={st.actText}>{doneWord(r)}</Text>}
              </Pressable>
              {error ? <Text accessibilityRole="alert" style={st.rowError}>{error}</Text> : null}
            </View>
          )}
          </View>
        )
      })}
    </View>
  )

  return (
    <View style={st.page}>
      <View style={st.card}>
        <View style={st.head}>
          <Text style={st.headTitle}>Each month</Text>
          <Pressable accessibilityRole="button" onPress={() => setForm('new')} style={({ pressed }) => [st.add, pressed && st.pressed]}><Text style={st.addText}>+ Add</Text></Pressable>
        </View>
        <View style={st.tiles}>
          <Tile label="Goes out" value={known ? formatAmount(totals.out, 0) : '—'} />
          <Tile label="Comes in" value={known ? formatAmount(totals.in, 0) : '—'} tone="green" />
        </View>
        <View style={st.tiles}>
          <Tile wide label={totals.next ? `Next · ${whenText(totals.next.nextDueDate)}` : 'Next'} value={known ? (totals.next ? totals.next.title : 'Nothing coming up') : '—'} />
        </View>
      </View>

      {data.rules === undefined && !data.error && <View accessibilityLabel="Loading" style={st.loading} />}
      {data.rules === undefined && data.error ? (
        <View style={[st.card, st.message]}>
          <Text style={st.messageText}>Could not load your repeating payments.</Text>
          <Pressable accessibilityRole="button" onPress={data.load} style={({ pressed }) => [st.button, pressed && st.pressed]}><Text style={st.buttonText}>Try again</Text></Pressable>
        </View>
      ) : null}
      {known && data.error ? (
        <View style={st.strip}>
          <Text accessibilityRole="alert" style={st.stripText}>Could not refresh your repeating payments.</Text>
          <Pressable accessibilityRole="button" onPress={data.load} style={({ pressed }) => [st.button, pressed && st.pressed]}><Text style={st.buttonText}>Try again</Text></Pressable>
        </View>
      ) : null}
      {known && rules.length === 0 && (
        <View style={[st.card, st.message]}>
          <Text style={st.messageTitle}>Nothing repeats yet</Text>
          <Text style={st.messageText}>Add rent, salary, a SIP or a subscription once, and it is added on its day or reminded to you.</Text>
          <Pressable accessibilityRole="button" onPress={() => setForm('new')} style={({ pressed }) => [st.add, pressed && st.pressed]}><Text style={st.addText}>+ Add</Text></Pressable>
        </View>
      )}

      {section('Waiting on you', waiting, true)}
      {section('Coming up', upcoming, false)}
      {section('Paused', paused, false)}

      <RecurringSheet rule={opened || null} pay={pay} onClose={() => setOpenId(null)} onEdit={() => { setForm(opened); setOpenId(null) }} onDeleted={() => setOpenId(null)} />
      <RecurringForm visible={form !== null} rule={form && form !== 'new' ? form : null} onClose={() => setForm(null)} onSaved={() => setForm(null)} />
    </View>
  )
}

const st = createStyles((theme) => ({
  page: { gap: 12 },
  card: { backgroundColor: theme.bg2, borderRadius: theme.radius.card, borderWidth: 1, borderColor: theme.border, padding: 16 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  headTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  add: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  addText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 8 },
  tile: { flex: 1, backgroundColor: theme.bg3, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 9 },
  wide: { flex: 1 },
  tileLabel: { fontSize: 12, color: theme.text3 },
  tileValue: { fontSize: 16, fontWeight: '700', color: theme.text },
  loading: { height: 96, borderRadius: 16, backgroundColor: theme.bg3 },
  message: { alignItems: 'center', paddingVertical: 28, gap: 8 },
  messageTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  messageText: { fontSize: 14, color: theme.text3, textAlign: 'center' },
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  stripText: { flex: 1, fontSize: 13, color: theme.red },
  button: { minHeight: 40, paddingHorizontal: 18, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 14, fontWeight: '700', color: theme.text },
  line: { fontSize: 13, color: theme.text3 },
  right: { alignItems: 'flex-end' },
  rightMain: { fontSize: 14, fontWeight: '700', color: theme.text },
  rightWhen: { fontSize: 12, fontWeight: '600', color: theme.text3 },
  actions: { paddingLeft: 56, paddingBottom: 10 },
  act: { minHeight: 44, alignSelf: 'flex-start', paddingHorizontal: 16, borderRadius: 999, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  actText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  rowError: { fontSize: 13, color: theme.red, marginTop: 6 },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
