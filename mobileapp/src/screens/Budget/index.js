import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { monthLine, rowView, sortRows, totalsOf } from '../../budgetLogic'
import { formatAmount } from '../../format'
import { Icon, Row } from '../../kit'
import { createStyles, theme } from '../../theme'
import { monthStart, monthTitle, stepMonth } from '../../transactionsLogic'
import BudgetForm from './BudgetForm'
import BudgetSheet from './BudgetSheet'
import Meter from './Meter'
import useBudget from './useBudget'

function Tile({ label, value, tone }) {
  return (
    <View style={st.tile}>
      <Text style={st.tileLabel}>{label}</Text>
      <Text style={[st.tileValue, tone && { color: theme[tone] }]} numberOfLines={1} adjustsFontSizeToFit>{value === null ? '—' : formatAmount(value, 0)}</Text>
    </View>
  )
}

export default function Budget({ onGo }) {
  const [month, setMonth] = useState(() => monthStart())
  const data = useBudget(month)
  const [openId, setOpenId] = useState(null)
  const [form, setForm] = useState(null) // null: closed, 'new', or the row being edited
  const thisMonth = monthStart().getTime() === month.getTime()
  const known = Array.isArray(data.rows)
  const rows = known ? sortRows(data.rows) : []
  const totals = totalsOf(rows)
  const opened = rows.find((r) => r.id === openId)
  const views = new Map(rows.map((r) => [r.id, rowView(r, month, formatAmount)]))

  return (
    <View style={st.page}>
      <View style={st.month}>
        <Text style={st.monthTitle}>{monthTitle(month)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setMonth(stepMonth(month, -1))} style={({ pressed }) => [st.arrow, pressed && st.pressed]}><Icon name="ChevronLeft" size={18} color={theme.text} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" disabled={thisMonth} onPress={() => setMonth(stepMonth(month, 1))} style={({ pressed }) => [st.arrow, thisMonth && st.off, pressed && st.pressed]}><Icon name="ChevronRight" size={18} color={theme.text} /></Pressable>
      </View>
      {thisMonth && <Text style={st.days}>{monthLine(month)}</Text>}

      <View style={st.tiles}>
        <Tile label="Budgeted" value={known ? totals.budgeted : null} />
        <Tile label="Spent" value={known ? totals.spent : null} />
        <Tile label={known && totals.over ? 'Over' : 'Left'} value={known ? totals.gap : null} tone={known ? (totals.over ? 'red' : 'green') : undefined} />
      </View>

      <View style={st.card}>
        <View style={st.head}>
          <Text style={st.headTitle}>Categories</Text>
          <Pressable accessibilityRole="button" onPress={() => setForm('new')} style={({ pressed }) => [st.add, pressed && st.pressed]}><Text style={st.addText}>+ Add budget</Text></Pressable>
        </View>

        {data.rows === undefined && !data.error && <View accessibilityLabel="Loading" style={st.loading} />}
        {data.rows === undefined && data.error ? (
          <View style={st.message}>
            <Text style={st.messageText}>Could not load your budgets.</Text>
            <Pressable accessibilityRole="button" onPress={data.load} style={({ pressed }) => [st.button, pressed && st.pressed]}><Text style={st.buttonText}>Try again</Text></Pressable>
          </View>
        ) : null}
        {known && data.error ? (
          <View style={st.strip}>
            <Text accessibilityRole="alert" style={st.stripText}>Could not refresh your budgets.</Text>
            <Pressable accessibilityRole="button" onPress={data.load} style={({ pressed }) => [st.button, pressed && st.pressed]}><Text style={st.buttonText}>Try again</Text></Pressable>
          </View>
        ) : null}
        {known && rows.length === 0 && (
          <View style={st.message}>
            <Text style={st.messageTitle}>No budgets yet</Text>
            <Text style={st.messageText}>Set a monthly limit for a category to see how much is left.</Text>
          </View>
        )}
        {rows.map((r, i) => {
          const v = views.get(r.id)
          return (
            <Row key={r.id} first={i === 0} mark={v.icon} tone="soon" title={v.name} onPress={() => setOpenId(r.id)}
              right={<View style={st.right}><Text style={[st.rightMain, v.over && { color: theme.red }]}>{v.leftText}</Text><Text style={st.rightPct}>{`${v.percent}%`}</Text></View>}>
              <Text style={st.line}>{v.line}</Text>
              <Meter percent={v.meter} tone={v.tone} />
            </Row>
          )
        })}
      </View>

      <BudgetSheet view={opened ? views.get(opened.id) : null} row={opened || null} month={month} onClose={() => setOpenId(null)}
        onEdit={() => { setForm(opened); setOpenId(null) }}
        onSeeAll={() => onGo('transactions', { category: opened.categoryId, month: month.getTime() })}
        onDeleted={() => setOpenId(null)} />
      <BudgetForm visible={form !== null} row={form && form !== 'new' ? form : null} rows={rows} onClose={() => setForm(null)} onSaved={() => setForm(null)} />
    </View>
  )
}

const st = createStyles((theme) => ({
  page: { gap: 12 },
  month: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  monthTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: theme.text },
  arrow: { width: 40, height: 40, borderRadius: 999, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  days: { fontSize: 14, color: theme.text3 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, backgroundColor: theme.bg3, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 9 },
  tileLabel: { fontSize: 12, color: theme.text3 },
  tileValue: { fontSize: 16, fontWeight: '700', color: theme.text },
  card: { backgroundColor: theme.bg2, borderRadius: theme.radius.card, borderWidth: 1, borderColor: theme.border, padding: 16 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  headTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  add: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  addText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  loading: { height: 96, borderRadius: 16, backgroundColor: theme.bg3, marginTop: 8 },
  message: { alignItems: 'center', paddingVertical: 28, gap: 8 },
  messageTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  messageText: { fontSize: 14, color: theme.text3, textAlign: 'center' },
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 8 },
  stripText: { flex: 1, fontSize: 13, color: theme.red },
  button: { minHeight: 40, paddingHorizontal: 18, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 14, fontWeight: '700', color: theme.text },
  line: { fontSize: 13, color: theme.text3 },
  right: { alignItems: 'flex-end' },
  rightMain: { fontSize: 14, fontWeight: '700', color: theme.text },
  rightPct: { fontSize: 12, color: theme.text3 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
