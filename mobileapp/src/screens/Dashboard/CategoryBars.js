import { StyleSheet, Text, View } from 'react-native'
import { categoryRows } from '../../dashboardLogic'
import { formatAmount } from '../../format'
import { theme } from '../../theme'

// Web shades: accent, accent 65% on white, accent 55% on black, accent 38% on white, then the last step of the palette
const SHADES = [theme.accent, '#f9b57f', '#6e3e19', '#fbcfae', theme.bg5]

export default function CategoryBars({ categories }) {
  const rows = categoryRows(categories)
  if (rows.length === 0) return <Text style={st.empty}>No spending in this period.</Text>
  return (
    <View>
      <View style={st.bar}>
        {rows.map((r, i) => <View key={r.name} style={{ flex: r.value, backgroundColor: SHADES[i] }} />)}
      </View>
      {rows.map((r, i) => (
        <View key={r.name} style={st.row}>
          <View style={[st.dot, { backgroundColor: SHADES[i] }]} />
          <Text style={st.name} numberOfLines={1}>{r.name}</Text>
          <Text style={st.share}>{`${r.share}%`}</Text>
          <Text style={st.value}>{formatAmount(r.value)}</Text>
        </View>
      ))}
    </View>
  )
}

const st = StyleSheet.create({
  empty: { textAlign: 'center', color: theme.text3, fontSize: 14, paddingVertical: 24 },
  bar: { flexDirection: 'row', height: 16, gap: 3, borderRadius: 999, overflow: 'hidden', marginTop: 12, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  dot: { width: 12, height: 12, borderRadius: 4 },
  name: { flex: 1, fontSize: 16, color: theme.text },
  share: { fontSize: 14, color: theme.text3 },
  value: { fontSize: 18, fontWeight: '700', color: theme.text }
})
