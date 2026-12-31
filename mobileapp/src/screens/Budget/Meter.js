import { View } from 'react-native'
import { createStyles, theme } from '../../theme'

// The bar of a row and of the detail. `tone` is red, amber or accent (budgetLogic.meterTone); `percent` 0 to 100.
export default function Meter({ percent, tone, height = 6 }) {
  return (
    <View style={[st.track, { height }]}>
      <View style={[st.fill, { width: `${percent}%`, backgroundColor: theme[tone] }]} />
    </View>
  )
}

const st = createStyles((theme) => ({
  track: { borderRadius: 999, backgroundColor: theme.bg3, overflow: 'hidden', marginTop: 6 },
  fill: { height: '100%', borderRadius: 999 }
}))
