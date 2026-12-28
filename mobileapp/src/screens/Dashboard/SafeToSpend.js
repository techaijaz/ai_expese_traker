import { Text, View } from 'react-native'
import { safeToSpend } from '../../dashboardLogic'
import { formatAmount } from '../../format'
import { createStyles, theme } from '../../theme'

// What the banks hold after card dues and bills; what people owe you is not part of it.
export default function SafeToSpend({ accounts, upcoming }) {
  const { safe, perDay, daysLeft } = safeToSpend(accounts, upcoming)
  return (
    <View style={st.box}>
      <Text style={[st.big, safe < 0 && { color: theme.amber }]}>{`${safe < 0 ? '− ' : ''}${formatAmount(Math.abs(safe))}`}</Text>
      {safe > 0 && <Text style={st.day}>{`${formatAmount(perDay)} a day for the next ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`}</Text>}
      <Text style={st.note}>Money in banks, less all card dues and bills still to pay. Money people owe you is not counted here.</Text>
    </View>
  )
}

const st = createStyles((theme) => ({
  box: { marginTop: 8 },
  big: { fontSize: 30, fontWeight: '800', color: theme.text },
  day: { fontSize: 14, fontWeight: '600', color: theme.text },
  note: { fontSize: 13, color: theme.text2, marginTop: 8 }
}))
