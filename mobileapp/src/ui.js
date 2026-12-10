import { useState } from 'react'
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'

export const colors = { ink: '#0e1b2e', mute: '#5b6b80', brand: '#f58a38', soft: '#fff3e6', line: '#dfe5ee', bg: '#f3f6f9', good: '#12805a', bad: '#c93425', link: '#b8530c' }

// sign-in screens use the warm palette of the web app
export const warm = { ink: '#2b1608', mute: '#86664f', faint: '#b59a86', line: '#ffe6d6', link: '#e0701a' }

export function Field({ label, right, secureTextEntry, ...props }) {
  const [shown, setShown] = useState(false)
  return (
    <View style={s.field}>
      <View style={s.labelRow}>
        <Text style={s.label}>{label}</Text>
        {right}
      </View>
      <View style={s.input}>
        <TextInput style={s.inputText} placeholderTextColor={warm.faint} autoCapitalize="none" autoCorrect={false} accessibilityLabel={label} secureTextEntry={secureTextEntry && !shown} {...props} />
        {secureTextEntry && (
          <Pressable accessibilityRole="button" accessibilityLabel={shown ? 'Hide password' : 'Show password'} onPress={() => setShown(!shown)} hitSlop={12}>
            <Image source={shown ? require('../assets/eye-off.png') : require('../assets/eye.png')} style={s.icon} />
          </Pressable>
        )}
      </View>
    </View>
  )
}

export function Button({ title, onPress, busy, ghost, accent, icon }) {
  const light = ghost && !accent
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={busy} style={({ pressed }) => [s.button, ghost && s.ghost, accent && s.accent, pressed && s.pressed]}>
      {busy ? <ActivityIndicator color={light ? colors.ink : '#fff'} /> : (
        <>
          {icon && <Image source={icon} style={s.icon} />}
          <Text style={[s.buttonText, light && s.ghostText, icon && s.googleText]}>{title}</Text>
        </>
      )}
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
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  label: { fontSize: 14, fontWeight: '500', color: warm.ink },
  input: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52, borderWidth: 1, borderColor: warm.line, borderRadius: 14, backgroundColor: '#fff', paddingHorizontal: 16 },
  inputText: { flex: 1, fontSize: 16, color: warm.ink, paddingVertical: 12 },
  icon: { width: 20, height: 20 },
  button: { flexDirection: 'row', gap: 10, backgroundColor: colors.ink, borderRadius: 999, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, marginTop: 6 },
  ghost: { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line },
  accent: { backgroundColor: colors.brand, experimental_backgroundImage: 'linear-gradient(95deg, #ffbb7a, #f58a38)', boxShadow: '0px 12px 24px -12px rgba(255, 138, 42, 0.7)' },
  pressed: { opacity: 0.8 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  ghostText: { color: colors.ink },
  googleText: { color: warm.ink },
  link: { color: warm.link, fontSize: 14, fontWeight: '600' }
})
