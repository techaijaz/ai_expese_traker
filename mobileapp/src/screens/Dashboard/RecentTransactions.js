import { Text, View } from 'react-native'
import { recentRow } from '../../dashboardLogic'
import { formatAmount } from '../../format'
import { Row } from '../../kit'
import { createStyles, theme } from '../../theme'

export default function RecentTransactions({ transactions }) {
  if (transactions.length === 0) return <Text style={st.empty}>No transactions yet.</Text>
  return (
    <View style={st.list}>
      {transactions.slice(0, 5).map((txn, i) => {
        const r = recentRow(txn)
        return (
          <Row
            key={txn.publicId || i}
            first={i === 0}
            title={r.title}
            mark={String(r.title || '?').trim().charAt(0).toUpperCase()}
            tone={r.isIn && !r.isTransfer ? 'in' : 'soon'}
            right={<Text style={[st.amount, { color: r.isTransfer ? theme.text2 : r.isIn ? theme.green : theme.text }]}>{`${r.sign}${formatAmount(txn.amount)}`}</Text>}
          >
            <Text style={st.about} numberOfLines={1}>{r.about}</Text>
          </Row>
        )
      })}
    </View>
  )
}

const st = createStyles((theme) => ({
  list: { marginTop: 12 },
  empty: { textAlign: 'center', color: theme.text3, fontSize: 14, paddingVertical: 24 },
  amount: { fontSize: 18, fontWeight: '600' },
  about: { fontSize: 14, color: theme.text3 }
}))
