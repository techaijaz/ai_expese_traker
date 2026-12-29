import { Pressable, Text, View } from 'react-native'
import { createStyles } from '../../theme'

// A button the phone cannot do yet: drawn like the web's, marked "Soon", does nothing.
export function SoonButton({ label, accent, pill }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel={`${label}, coming soon`} style={[st.btn, pill && st.pill]}>
      <Text style={[st.text, accent && st.accent]}>{label}</Text>
      <Text style={st.soon}>Soon</Text>
    </Pressable>
  )
}

export function Actions({ labels }) {
  return <View style={st.row}>{labels.map(([label, accent]) => <SoonButton key={label} label={label} accent={accent} />)}</View>
}

const st = createStyles((theme) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 6 },
  btn: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, borderRadius: 12 },
  pill: { borderWidth: 1, borderColor: theme.border, borderRadius: 999, minHeight: 44, paddingHorizontal: 16 },
  text: { fontSize: 14, fontWeight: '700', color: theme.text2 },
  accent: { color: theme.accent },
  soon: { fontSize: 10, fontWeight: '700', color: theme.text3, backgroundColor: theme.bg3, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' }
}))
