import { Text, View } from 'react-native'
import { periodRows } from '../../dashboardLogic'
import { formatAmount } from '../../format'
import { Row } from '../../kit'
import { createStyles, theme } from '../../theme'

export default function PeriodTotals({ overview }) {
  return (
    <View style={st.list}>
      {periodRows(overview).map((r, i) => (
        <Row key={r.label} first={i === 0} title={r.label} mark={r.mark} tone={r.tone} right={<Text style={[st.value, r.value < 0 && { color: theme.red }]}>{formatAmount(r.value)}</Text>}>
          <Text style={st.note}>{r.note}</Text>
        </Row>
      ))}
    </View>
  )
}

const st = createStyles((theme) => ({
  list: { marginTop: 12 },
  value: { fontSize: 18, fontWeight: '700', color: theme.text },
  note: { fontSize: 14, color: theme.text3 }
}))
