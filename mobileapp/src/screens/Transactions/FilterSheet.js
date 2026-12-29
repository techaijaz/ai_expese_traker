import { Pressable, Text, View } from 'react-native'
import Sheet from '../../kit/Sheet'
import { PickerSheet } from '../../kit/settings'
import { createStyles } from '../../theme'
import { TYPES } from '../../transactionsLogic'

const ALL = { value: 'all', label: 'All' }

// Filters apply as they are chosen, like the web; the button only closes the sheet.
export default function FilterSheet({ visible, onClose, filters, onChange, onClear, lists, total }) {
  const pick = (key) => (value) => onChange({ ...filters, [key]: value })
  const select = (title, key, items) => (
    <View style={st.group}>
      <Text style={st.label}>{title}</Text>
      <PickerSheet title={title} value={filters[key]} options={[ALL, ...items]} onChange={pick(key)} searchable={items.length > 8} />
    </View>
  )
  return (
    <Sheet visible={visible} onClose={onClose} label="filter">
      <Text style={st.title}>Filter</Text>
      <Text style={st.label}>Type</Text>
      <View style={st.pills}>
        {TYPES.map(([value, label]) => (
          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: filters.type === value }} onPress={() => pick('type')(value)} style={({ pressed }) => [st.pill, filters.type === value && st.pillOn, pressed && st.pressed]}>
            <Text style={[st.pillText, filters.type === value && st.pillTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {select('Account', 'account', lists.accounts)}
      {select('Category', 'category', lists.categories)}
      {select('Person', 'party', lists.parties)}
      <View style={st.acts}>
        <Pressable accessibilityRole="button" onPress={onClear} style={({ pressed }) => [st.btn, st.out, pressed && st.pressed]}><Text style={st.outText}>Clear</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [st.btn, st.main, pressed && st.pressed]}><Text style={st.mainText}>{total == null ? 'Done' : `Show ${total} ${total === 1 ? 'entry' : 'entries'}`}</Text></Pressable>
      </View>
    </Sheet>
  )
}

const st = createStyles((theme) => ({
  title: { fontSize: 18, fontWeight: '700', color: theme.text, marginBottom: 6 },
  label: { fontSize: 15, fontWeight: '700', color: theme.text, marginTop: 14, marginBottom: 8 },
  group: { alignItems: 'flex-start' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { minHeight: 40, justifyContent: 'center', borderWidth: 1, borderColor: theme.border, borderRadius: theme.radius.pill, paddingHorizontal: 14 },
  pillOn: { backgroundColor: theme.accent, borderColor: 'transparent' },
  pillText: { fontSize: 14, fontWeight: '700', color: theme.text },
  pillTextOn: { color: '#fff' },
  acts: { flexDirection: 'row', gap: 10, marginTop: 20 },
  btn: { flex: 1, minHeight: 48, borderRadius: theme.radius.pill, alignItems: 'center', justifyContent: 'center' },
  out: { borderWidth: 1, borderColor: theme.border },
  outText: { fontSize: 15, fontWeight: '700', color: theme.text },
  main: { backgroundColor: theme.accent },
  mainText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
