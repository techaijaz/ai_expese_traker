import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'

export const colors = { ink: '#0e1b2e', mute: '#5b6b80', brand: '#f58a38', soft: '#fff3e6', line: '#dfe5ee', bg: '#f3f6f9', good: '#12805a', bad: '#c93425', link: '#b8530c' }

export function Field({ label, ...props }) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput style={s.input} placeholderTextColor="#9aa7b8" autoCapitalize="none" autoCorrect={false} accessibilityLabel={label} {...props} />
    </View>
  )
}

export function Button({ title, onPress, busy, ghost }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={busy} style={({ pressed }) => [s.button, ghost && s.ghost, pressed && s.pressed]}>
      {busy ? <ActivityIndicator color={ghost ? colors.ink : '#fff'} /> : <Text style={[s.buttonText, ghost && s.ghostText]}>{title}</Text>}
    </Pressable>
  )
}

export function LinkText({ title, onPress }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8}>
      <Text style={s.link}>{title}</Text>
    </Pressable>
  )
}

export const s = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontWeight: '600', color: colors.ink, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.ink },
  button: { backgroundColor: colors.ink, borderRadius: 999, minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 6 },
  ghost: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: colors.line },
  pressed: { opacity: 0.8 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  ghostText: { color: colors.ink },
  link: { color: colors.link, fontWeight: '600', paddingVertical: 6 }
})
