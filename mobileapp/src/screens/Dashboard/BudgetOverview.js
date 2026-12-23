import { StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Text as SvgText } from 'react-native-svg'
import { budgetRing } from '../../dashboardLogic'
import { theme } from '../../theme'

const SHOWN = 6
const COLORS = { red: theme.red, accent: theme.accent, green: theme.green }

export default function BudgetOverview({ budgets }) {
  if (budgets.length === 0) return <Text style={st.empty}>No budgets yet.</Text>
  const now = new Date()
  const daysLeft = Math.max(1, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate())
  return (
    <View style={st.grid}>
      {budgets.slice(0, SHOWN).map((b) => {
        const r = budgetRing(b, daysLeft)
        return (
          <View key={r.name} style={st.cell}>
            <Svg accessibilityLabel={`${r.name}: ${r.percent} percent used`} width={92} height={92} viewBox="0 0 100 100">
              <Circle cx="50" cy="50" r="40" fill="none" stroke={theme.bg4} strokeWidth="11" />
              <Circle cx="50" cy="50" r="40" fill="none" stroke={COLORS[r.color]} strokeWidth="11" strokeLinecap="round" strokeDasharray={`${(Math.min(r.percent, 100) * 251.3) / 100} 251.3`} transform="rotate(-90 50 50)" />
              <SvgText x="50" y="57" textAnchor="middle" fontSize="21" fontWeight="700" fill={theme.text}>{`${r.percent}%`}</SvgText>
            </Svg>
            <Text style={st.name} numberOfLines={1}>{r.name}</Text>
            <Text style={[st.note, r.over && { color: theme.red }]}>{r.note}</Text>
          </View>
        )
      })}
    </View>
  )
}

const st = StyleSheet.create({
  empty: { textAlign: 'center', color: theme.text3, fontSize: 14, paddingVertical: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 20, marginTop: 16 },
  cell: { width: '33.33%', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  name: { fontSize: 16, fontWeight: '700', color: theme.text, maxWidth: '100%' },
  note: { fontSize: 13, color: theme.text3, textAlign: 'center' }
})
