import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { Icon } from '../../kit'
import { createStyles, theme } from '../../theme'

export function ActionButton({ label, accent, danger, pill, grow, disabled, onPress }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [st.btn, pill && st.pill, grow && { flex: 1, justifyContent: 'center' }, disabled && st.dim, pressed && st.pressed]}>
      <Text style={[st.text, accent && st.accent, danger && st.danger]}>{label}</Text>
    </Pressable>
  )
}

// The buttons joined under a card. items: { label, accent?, danger?, soon?, onPress? }; `more` adds the ⋯ button.
export function Actions({ items, onMore, busy }) {
  const disabled = busy
  return (
    <View style={st.row}>
      {items.map((i) => <ActionButton key={i.label} {...i} disabled={disabled} />)}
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
}))
