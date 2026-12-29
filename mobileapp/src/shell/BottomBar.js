import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { createStyles, experimentalGradient, theme } from '../theme'
import { Icon } from '../kit'
import { barItems } from './nav'

// Dashboard, Transactions, a raised "+" (new entry), Accounts, More.
export default function BottomBar({ page, onGo, onMore, onAdd }) {
  const { bottom } = useSafeAreaInsets()
  const [first, ...rest] = barItems()
  const tab = (item) => {
    const color = page === item.key ? theme.accent : theme.text3
    return (
      <Pressable key={item.key} accessibilityRole="button" onPress={() => onGo(item.key)} style={st.item}>
        <Icon name={item.icon} size={20} color={color} />
        <Text style={[st.label, { color }]}>{item.label}</Text>
      </Pressable>
    )
  }
  return (
    <View style={[st.bar, { paddingBottom: Math.max(8, bottom) }]}>
      {tab(first)}
      {tab(rest[0])}
      <Pressable accessibilityRole="button" accessibilityLabel="New transaction" onPress={onAdd} style={({ pressed }) => [st.plus, pressed && { opacity: 0.85 }]}><Icon name="Plus" size={24} color="#fff" strokeWidth={3} /></Pressable>
      {tab(rest[1])}
      <Pressable accessibilityRole="button" onPress={onMore} style={st.item}>
        <Icon name="MoreHorizontal" size={20} color={theme.text3} />
        <Text style={[st.label, { color: theme.text3 }]}>More</Text>
      </Pressable>
    </View>
  )
}

const st = createStyles((theme) => ({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 4, paddingBottom: 8, backgroundColor: theme.bg2, borderTopWidth: 1, borderTopColor: theme.border },
  item: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 4 },
  label: { fontSize: 10, fontWeight: '700' },
  plus: { width: 56, height: 56, marginTop: -24, marginHorizontal: 4, borderRadius: 999, borderWidth: 4, borderColor: theme.bg2, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center', ...experimentalGradient }
}))
