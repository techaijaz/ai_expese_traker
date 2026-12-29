import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { Icon } from '../../kit'
import { createStyles, theme } from '../../theme'

// A button the phone cannot do yet: drawn like the web's, marked "Soon", does nothing.
export function SoonButton({ label, accent, pill }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel={`${label}, coming soon`} style={[st.btn, pill && st.pill]}>
      <Text style={[st.text, accent && st.accent]}>{label}</Text>
      <Text style={st.soon}>Soon</Text>
    </Pressable>
  )
}

export function ActionButton({ label, accent, danger, pill, disabled, onPress }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [st.btn, pill && st.pill, pill && { flex: 1, justifyContent: 'center' }, disabled && st.dim, pressed && st.pressed]}>
      <Text style={[st.text, accent && st.accent, danger && st.danger]}>{label}</Text>
    </Pressable>
  )
}

// The buttons joined under a card. items: { label, accent?, danger?, soon?, onPress? }; `more` adds the ⋯ button.
export function Actions({ items, onMore, busy }) {
  const disabled = busy
  return (
    <View style={st.row}>
      {items.map((i) => (i.soon ? <SoonButton key={i.label} label={i.label} /> : <ActionButton key={i.label} {...i} disabled={disabled} />))}
      {busy ? <ActivityIndicator accessibilityLabel="Working" color={theme.text} style={st.spin} /> : onMore ? (
        <Pressable accessibilityRole="button" accessibilityLabel="More" disabled={disabled} onPress={onMore} style={({ pressed }) => [st.btn, st.more, disabled && st.dim, pressed && st.pressed]}>
          <Icon name="MoreHorizontal" size={20} color={theme.text} />
        </Pressable>
      ) : null}
    </View>
  )
}

const st = createStyles((theme) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, padding: 6 },
  btn: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, borderRadius: 12 },
  pill: { borderWidth: 1, borderColor: theme.border, borderRadius: 999, minHeight: 44, paddingHorizontal: 16 },
  spin: { marginLeft: 'auto', width: 40 },
  more: { marginLeft: 'auto', width: 40, justifyContent: 'center' },
  text: { fontSize: 14, fontWeight: '700', color: theme.text },
  accent: { color: theme.accent },
  danger: { color: theme.red },
  dim: { opacity: 0.5 },
  pressed: { backgroundColor: theme.bg3 },
  soon: { fontSize: 10, fontWeight: '700', color: theme.text3, backgroundColor: theme.bg3, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden' }
}))
