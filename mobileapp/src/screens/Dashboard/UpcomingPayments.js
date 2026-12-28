import { Text, View } from 'react-native'
import { dueTone, dueWhen, daysUntil } from '../../dashboardLogic'
import { formatAmount } from '../../format'
import { Row } from '../../kit'
import { createStyles, theme, tones } from '../../theme'

const SHOWN = 4
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

export default function UpcomingPayments({ payments }) {
  if (payments.length === 0) return <Text style={st.empty}>Nothing due in the next 30 days.</Text>
  const now = new Date()
  return (
    <View style={st.list}>
      {payments.slice(0, SHOWN).map((p, i) => {
        const days = daysUntil(p.dueDate, now)
        const tone = dueTone(days)
        const color = tone === 'later' ? theme.text3 : tones[tone].fg
        const due = String(p.dueDate)
        return (
          <Row
            key={`${p.kind}-${p.id}-${p.dueDate}`}
            first={i === 0}
            title={p.title}
            tone={tone}
            mark={<><Text style={[st.day, { color: tones[tone].fg }]}>{due.slice(8, 10)}</Text><Text style={[st.mon, { color: tones[tone].fg }]}>{MONTHS[Number(due.slice(5, 7)) - 1]}</Text></>}
            right={<View style={st.paid}><Text style={st.paidText}>Mark paid</Text></View>}
          >
            <Text style={st.amount}>{formatAmount(p.amount)}</Text>
            <Text style={[st.when, { color }]}>{dueWhen(days)}</Text>
          </Row>
        )
      })}
      {payments.length > SHOWN && <Text style={st.more}>{`${payments.length - SHOWN} more due later`}</Text>}
    </View>
  )
}

const st = createStyles((theme) => ({
  list: { marginTop: 12 },
  empty: { textAlign: 'center', color: theme.text3, fontSize: 14, paddingVertical: 24 },
  day: { fontSize: 20, fontWeight: '700', lineHeight: 22 },
  mon: { fontSize: 10, fontWeight: '700' },
  amount: { fontSize: 18, fontWeight: '700', color: theme.text },
  when: { fontSize: 14, fontWeight: '700' },
  paid: { backgroundColor: theme.text, borderRadius: 999, minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
  paidText: { color: theme.bg2, fontSize: 14, fontWeight: '700' },
  more: { paddingTop: 8, fontSize: 14, color: theme.text3 }
}))
