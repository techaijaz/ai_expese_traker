import { Text } from 'react-native'
import { createStyles } from '../theme'

export default function Soon({ label }) {
  return <Text style={st.text}>{label} is coming soon.</Text>
}

const st = createStyles((theme) => ({ text: { textAlign: 'center', color: theme.text3, paddingVertical: 48 } }))
