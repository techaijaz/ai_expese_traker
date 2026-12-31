import { useState } from 'react'
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { createStyles, theme } from '../theme'
import Icon from './Icon'
import { Card } from './index'

// A Settings card: a heading, then rows. `danger` gives the red border of the Danger zone.
export function SettingsCard({ title, danger, children }) {
  return (
    <Card style={danger && st.danger}>
      <Text style={[st.cardTitle, danger && { color: theme.red }]}>{title}</Text>
      {children}
    </Card>
  )
}

// Label and hint on the left, the control on the right. A line between rows (not above the first, put `first`).
export function SettingRow({ label, hint, first, children }) {
  return (
    <View style={[st.row, first && st.rowFirst]}>
      <View style={st.rowText}>
        <Text style={st.label}>{label}</Text>
        {hint ? <Text style={st.hint}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  )
}

// options: [key, label, icon?][]
export function Segmented({ value, options, onChange }) {
  return (
    <View style={st.segmented}>
      {options.map(([key, label, icon]) => (
        <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === value }} onPress={() => onChange(key)} style={[st.seg, key === value && st.segOn]}>
          {icon ? <Icon name={icon} size={14} color={key === value ? '#fff' : theme.text2} /> : null}
          <Text style={[st.segText, key === value && st.segTextOn]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  )
}

// A pill with the current choice; tapping opens a bottom list. options: { value, label }[]
// `full` stretches it across the form like a field, with `hint` (e.g. "Available ₹100") under the choice; the Settings pill is the default.
export function PickerSheet({ title, value, options, onChange, searchable, disabled, full, hint, placeholder, changed }) {
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value)
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={() => setOpen(true)} style={[st.pill, full && st.pillFull, changed && st.pillChanged, disabled && st.dim]}>
        <View style={full ? st.fullText : st.shrinkText}>
          <Text style={[st.pillText, full && !current && { color: theme.text3 }]} numberOfLines={1}>{current?.label ?? placeholder ?? value ?? '–'}</Text>
          {full && hint ? <Text style={st.pillHint} numberOfLines={1}>{hint}</Text> : null}
        </View>
        <Icon name="ChevronDown" size={16} color={theme.text3} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <SafeAreaProvider>
          <Sheet title={title} value={value} options={options} searchable={searchable} onClose={() => setOpen(false)} onPick={(v) => { setOpen(false); onChange(v) }} />
        </SafeAreaProvider>
      </Modal>
    </>
  )
}

function Sheet({ title, value, options, searchable, onClose, onPick }) {
  const { bottom } = useSafeAreaInsets()
  const [query, setQuery] = useState('')
  const shown = query ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase())) : options
  return (
    <View style={st.root}>
      <Pressable accessibilityLabel={`Close ${title}`} style={st.backdrop} onPress={onClose} />
      <View style={[st.sheet, searchable && st.sheetTall, { paddingBottom: 12 + bottom }]}>
        <Text style={st.sheetTitle}>{title}</Text>
        {searchable ? <TextInput style={st.search} placeholder="Search" placeholderTextColor={theme.text3} value={query} onChangeText={setQuery} autoCorrect={false} accessibilityLabel={`Search ${title}`} /> : null}
        <FlatList
          data={shown}
          keyExtractor={(o) => String(o.value)}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={st.empty}>Nothing found</Text>}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" disabled={item.disabled} onPress={() => onPick(item.value)} style={[st.option, item.disabled && { opacity: 0.45 }]}>
              <Text style={[st.optionText, item.value === value && st.optionOn]}>{item.label}</Text>
              {item.value === value ? <Icon name="Check" size={18} color={theme.accent} /> : null}
            </Pressable>
          )}
        />
      </View>
    </View>
  )
}

// A compact button for a row: outlined, red when `danger`.
export function SmallButton({ title, onPress, busy, danger }) {
  const color = danger ? theme.red : theme.text
  return (
    <Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={({ pressed }) => [st.small, danger && st.smallDanger, pressed && { opacity: 0.7 }]}>
      {busy ? <ActivityIndicator size="small" color={color} /> : <Text style={[st.smallText, { color }]}>{title}</Text>}
    </Pressable>
  )
}

// One small line under a row: the result of a save.
export function Notice({ text, tone = 'ok' }) {
  if (!text) return null
  return <Text style={[st.notice, { color: tone === 'error' ? theme.red : theme.green }]}>{text}</Text>
}

const st = createStyles((theme) => ({
  cardTitle: { fontSize: 20, fontWeight: '700', color: theme.text, marginBottom: 6 },
  danger: { borderColor: 'rgba(239, 68, 68, 0.4)' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.border },
  rowFirst: { borderTopWidth: 0 },
  rowText: { flex: 1, minWidth: 0 },
  label: { fontSize: 16, fontWeight: '600', color: theme.text },
  hint: { fontSize: 13, lineHeight: 18, color: theme.text3, marginTop: 2 },
  segmented: { flexDirection: 'row', backgroundColor: theme.bg3, borderRadius: theme.radius.pill, padding: 3 },
  seg: { flexDirection: 'row', gap: 6, paddingHorizontal: 14, minHeight: 34, borderRadius: theme.radius.pill, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: theme.accent },
  segText: { fontSize: 14, fontWeight: '600', color: theme.text2 },
  segTextOn: { color: '#fff' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 190, minHeight: 40, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg3, borderRadius: theme.radius.pill, paddingHorizontal: 14 },
  pillText: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: theme.text },
  pillFull: { alignSelf: "stretch", maxWidth: undefined, minHeight: 52, justifyContent: "space-between", borderRadius: 14, backgroundColor: theme.bg2 },
  pillChanged: { borderColor: theme.accent },
  fullText: { flex: 1, minWidth: 0 },
  shrinkText: { flexShrink: 1 },
  pillHint: { fontSize: 12, color: theme.text3, marginTop: 1 },
  dim: { opacity: 0.5 },
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { maxHeight: '70%', backgroundColor: theme.bg2, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 20, paddingHorizontal: 20 },
  sheetTall: { height: '70%' }, // a fixed height so filtering does not shrink the sheet down behind the keyboard
  sheetTitle: { fontSize: 18, fontWeight: '700', color: theme.text, marginBottom: 10 },
  search: { minHeight: 44, borderWidth: 1, borderColor: theme.border, borderRadius: 14, paddingHorizontal: 14, fontSize: 15, color: theme.text, marginBottom: 8 },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, borderTopWidth: 1, borderTopColor: theme.border },
  optionText: { flex: 1, fontSize: 16, color: theme.text },
  optionOn: { color: theme.accent, fontWeight: '700' },
  tick: { color: theme.accent, fontSize: 18, fontWeight: '700' },
  empty: { paddingVertical: 20, color: theme.text3, textAlign: 'center' },
  small: { minHeight: 40, minWidth: 96, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.border, borderRadius: theme.radius.pill, paddingHorizontal: 16 },
  smallDanger: { borderColor: 'rgba(239, 68, 68, 0.4)' },
  smallText: { fontSize: 14, fontWeight: '700' },
  notice: { fontSize: 13, marginTop: 2, marginBottom: 4 }
}))
