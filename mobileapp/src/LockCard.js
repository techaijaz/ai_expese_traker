import { useState } from 'react'
import { Pressable, Switch, Text, View } from 'react-native'
import { authenticate, canLock, saveLock } from './lock'
import { IDLE_CHOICES } from './lockPolicy'
import { createStyles, theme } from './theme'

export default function LockCard({ settings, onChange }) {
  const [note, setNote] = useState('')

  const update = async (next) => {
    await saveLock(next)
    onChange(next)
  }

  const toggle = async (value) => {
    setNote('')
    if (value && !(await canLock())) return setNote('Set a screen lock (PIN, pattern or fingerprint) in Android settings first.')
    // turning it on or off needs the phone owner, so a borrowed unlocked phone cannot change it
    const result = await authenticate(value ? 'Turn on app lock' : 'Turn off app lock')
    if (result.success) await update({ ...settings, on: value })
  }

  return (
    <View style={st.card}>
      <View style={st.row}>
        <View style={st.text}>
          <Text style={st.heading}>App lock</Text>
          <Text style={st.body}>Ask for your fingerprint, face or phone PIN to open Capistat.</Text>
        </View>
        <Switch accessibilityLabel="App lock" value={settings.on} onValueChange={toggle} trackColor={{ true: theme.accent }} />
      </View>
      {settings.on && (
        <View style={st.seg}>
          {IDLE_CHOICES.map((c) => (
            <Pressable key={c.seconds} accessibilityRole="button" onPress={() => update({ ...settings, idle: c.seconds })} style={[st.opt, settings.idle === c.seconds && st.optOn]}>
              <Text style={[st.optText, settings.idle === c.seconds && st.optTextOn]}>{c.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {settings.on && <Text style={st.hint}>Lock again after you leave the app for this long.</Text>}
      {note ? <Text style={st.error}>{note}</Text> : null}
    </View>
  )
}

const st = createStyles((theme) => ({
  card: { backgroundColor: theme.bg2, borderRadius: 18, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: theme.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  heading: { fontSize: 17, fontWeight: '700', color: theme.text, marginBottom: 4 },
  body: { color: theme.text2, lineHeight: 20 },
  seg: { flexDirection: 'row', gap: 8, marginTop: 14 },
  opt: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: theme.border },
  optOn: { backgroundColor: theme.accentGlow, borderColor: theme.accent },
  optText: { color: theme.text2, fontWeight: '600' },
  optTextOn: { color: theme.link },
  hint: { color: theme.text2, fontSize: 13, marginTop: 10 },
  error: { color: theme.red, marginTop: 10 }
}))
