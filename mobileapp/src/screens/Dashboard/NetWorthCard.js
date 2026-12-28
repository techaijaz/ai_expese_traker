import { Text, View } from 'react-native'
import { formatAmount } from '../../format'
import { netWorthLines } from '../../dashboardLogic'
import { Card, Pill, PanelState } from '../../kit'
import { createStyles, theme } from '../../theme'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const money = (value) => formatAmount(value, 0)

const Line = ({ line, minus }) => (
  <View style={st.line}>
    <View style={st.lineText}>
      <Text style={st.label}>{line.label}</Text>
      {line.hint ? <Text style={st.hint}>{line.hint}</Text> : null}
    </View>
    <Text style={[st.value, !minus && { color: theme.green }]}>{`${minus ? '−' : '+'} ${money(line.value)}`}</Text>
  </View>
)

// Today's net worth as a plain sum, the same figures as the web card
export default function NetWorthCard({ overview, upcoming, onRetry }) {
  return (
    <Card style={st.card}>
      <PanelState data={overview} what="your net worth" onRetry={onRetry}>
        {(o) => {
          const now = new Date()
          const { net, tag, plus, minus } = netWorthLines(o, upcoming, now)
          return (
            <View>
              <Text style={st.title}>Your net worth</Text>
              <Text style={st.sub}>{`as of today, ${now.getDate()} ${MONTHS[now.getMonth()]}`}</Text>
              <Text style={st.big}>{money(net)}</Text>
              {tag ? <Pill tone={net > 0 ? 'in' : 'warn'}>{tag}</Pill> : null}
              <Text style={st.note}>Everything you have, minus everything you have to pay.</Text>
              <Text style={st.link}>See the full picture</Text>
              <View style={st.lines}>
                {plus.map((l) => <Line key={l.label} line={l} />)}
                {minus.map((l) => <Line key={l.label} line={l} minus />)}
                <View style={st.total}>
                  <Text style={st.totalText}>Net worth</Text>
                  <Text style={st.totalText}>{money(net)}</Text>
                </View>
              </View>
            </View>
          )
        }}
      </PanelState>
    </Card>
  )
}

const st = createStyles((theme) => ({
  card: { padding: 20 },
  title: { fontSize: 15, color: theme.text2 },
  sub: { fontSize: 12, color: theme.text3 },
  big: { fontSize: 36, fontWeight: '800', color: theme.text, marginTop: 4, marginBottom: 8 },
  note: { fontSize: 13, color: theme.text2, marginTop: 12 },
  link: { fontSize: 12, fontWeight: '600', color: theme.link, marginTop: 8 },
  lines: { marginTop: 16 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: theme.border },
  lineText: { flex: 1, minWidth: 0 },
  label: { fontSize: 14, color: theme.text },
  hint: { fontSize: 12, color: theme.text3 },
  value: { fontSize: 14, fontWeight: '700', color: theme.text },
  total: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 12, borderTopWidth: 2, borderTopColor: theme.border },
  totalText: { fontSize: 15, fontWeight: '800', color: theme.text }
}))
