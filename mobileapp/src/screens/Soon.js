import { StyleSheet, Text } from 'react-native'
import { theme } from '../theme'

export default function Soon({ label }) {
  return <Text style={st.text}>{label} is coming soon.</Text>
}

const st = StyleSheet.create({ text: { textAlign: 'center', color: theme.text3, paddingVertical: 48 } })
