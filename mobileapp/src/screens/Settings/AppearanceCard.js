import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Notice, PickerSheet, Segmented, SettingRow, SettingsCard } from '../../kit/settings'
import { ACCENTS, LANGUAGES, THEMES } from '../../regions'
import { api } from '../../session'
import { createStyles } from '../../theme'

const LANGUAGE_OPTIONS = LANGUAGES.map(([value, label]) => ({ value, label }))

// Theme, Language and Accent colour, saved at once like the web's Appearance card. The new look shows as soon as the saved user is updated.
export default function AppearanceCard({ user, onUser }) {
  const saved = user?.settings || {}
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async (change) => {
    setSaving(true)
    setError('')
    try {
      const settings = await api.request('PUT', '/user-settings', change)
      const merged = await api.updateUser({ settings })
      if (merged) onUser(merged)
    } catch (e) {
      setError(e.message || 'Failed to save preferences')
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsCard title="Appearance">
      <SettingRow label="Theme" first>
        <Segmented value={saved.theme || 'light'} options={THEMES} onChange={(theme) => !saving && save({ theme })} />
      </SettingRow>
      <SettingRow label="Language">
        <PickerSheet title="Language" value={saved.language || 'en'} options={LANGUAGE_OPTIONS} disabled={saving} onChange={(language) => save({ language })} />
      </SettingRow>
      <View style={st.accent}>
        <Text style={st.label}>Accent colour</Text>
        <View style={st.dots}>
          {ACCENTS.map((a) => (
            <Pressable
              key={a.key} accessibilityRole="button" accessibilityLabel={a.name} accessibilityState={{ selected: (saved.accentColor || 'orange') === a.key }} disabled={saving}
              onPress={() => save({ accentColor: a.key })} style={[st.dot, { backgroundColor: a.color }, (saved.accentColor || 'orange') === a.key && st.dotOn]}
            />
          ))}
        </View>
      </View>
      <Notice text={error} tone="error" />
    </SettingsCard>
  )
}

const st = createStyles((theme) => ({
  accent: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.border },
  label: { fontSize: 16, fontWeight: '600', color: theme.text },
  dots: { flexDirection: 'row', gap: 12, marginTop: 12 },
  dot: { width: 32, height: 32, borderRadius: 16 },
  dotOn: { borderWidth: 3, borderColor: theme.bg2, boxShadow: `0 0 0 2px ${theme.text}` }
}))
