import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { monthGrid } from '../editLogic'
import { formatDate } from '../format'
import { createStyles, theme } from '../theme'
import { monthTitle, stepMonth } from '../transactionsLogic'
import Icon from './Icon'
import Sheet from './Sheet'

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

// A field that shows a date and opens a month grid (any day, past or future, as the web calendar). Plain JS, no package.
// Nothing changes until Done; the sheet starts on the month of the current value.
export default function DatePicker({ value, onChange, title = 'Choose a date', disabled, changed }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1))
  const today = new Date()

  const show = () => {
    setDraft(value)
    setMonth(new Date(value.getFullYear(), value.getMonth(), 1))
    setOpen(true)
  }
  const done = () => { setOpen(false); if (!same(draft, value)) onChange(draft) }

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={show} style={({ pressed }) => [st.field, changed && st.changed, pressed && st.pressed]}>
        <Text style={st.value}>{formatDate(value)}</Text>
        <Icon name="Calendar" size={18} color={theme.text3} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} label={title}
        footer={(
          <View style={st.foot}>
            <Pressable accessibilityRole="button" onPress={() => { setDraft(today); setMonth(new Date(today.getFullYear(), today.getMonth(), 1)) }} style={({ pressed }) => [st.out, pressed && st.pressed]}><Text style={st.outText}>Today</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={done} style={({ pressed }) => [st.go, pressed && st.pressed]}><Text style={st.goText}>Done</Text></Pressable>
          </View>
        )}>
        <Text style={st.title}>{title}</Text>
        <View style={st.monthRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setMonth(stepMonth(month, -1))} style={({ pressed }) => [st.arrow, pressed && st.pressed]}><Icon name="ChevronLeft" size={18} color={theme.text} /></Pressable>
          <Text style={st.monthTitle}>{monthTitle(month)}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => setMonth(stepMonth(month, 1))} style={({ pressed }) => [st.arrow, pressed && st.pressed]}><Icon name="ChevronRight" size={18} color={theme.text} /></Pressable>
        </View>
        <View style={st.week}>{WEEK.map((d) => <Text key={d} style={st.weekDay}>{d}</Text>)}</View>
        {monthGrid(month).map((week, w) => (
          <View key={w} style={st.week}>
            {week.map((day, i) => day ? (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={formatDate(day)} accessibilityState={{ selected: same(day, draft) }} onPress={() => setDraft(day)} style={st.cell}>
                <View style={[st.day, same(day, today) && st.today, same(day, draft) && st.picked]}>
                  <Text style={[st.dayText, same(day, draft) && st.pickedText]}>{day.getDate()}</Text>
                </View>
              </Pressable>
            ) : <View key={i} style={st.cell} />)}
          </View>
        ))}
      </Sheet>
    </>
  )
}

const st = createStyles((theme) => ({
  field: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2 },
  changed: { borderColor: theme.accent },
  value: { fontSize: 16, color: theme.text },
  title: { fontSize: 20, fontWeight: '700', color: theme.text, marginBottom: 10 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  monthTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  arrow: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  weekDay: { flex: 1, textAlign: 'center', fontSize: 12, color: theme.text3, paddingVertical: 6 },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 2 },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 2, borderColor: theme.accent },
  picked: { backgroundColor: theme.accent, borderColor: theme.accent },
  dayText: { fontSize: 15, fontWeight: '600', color: theme.text },
  pickedText: { color: '#fff' },
  foot: { flexDirection: 'row', gap: 10, paddingTop: 12 },
  out: { flex: 1, minHeight: 48, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  outText: { fontSize: 15, fontWeight: '700', color: theme.text },
  go: { flex: 1, minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.accent },
  goText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
