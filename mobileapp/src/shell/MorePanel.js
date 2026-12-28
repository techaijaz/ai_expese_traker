import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { createStyles, theme } from '../theme'
import { Icon } from '../kit'
import { confirmLogout } from './confirmLogout'
import { visibleNav } from './nav'

const SECTIONS = [null, 'Money', 'Insights', 'Administration']

// The web's sidebar as a panel from the left. Pages not built yet are marked "Soon" and do nothing.
export default function MorePanel(props) {
  // a Modal is its own native window, so it needs its own safe-area provider
  return (
    <Modal visible={props.open} transparent animationType="fade" onRequestClose={props.onClose} statusBarTranslucent>
      <SafeAreaProvider><Panel {...props} /></SafeAreaProvider>
    </Modal>
  )
}

function Panel({ user, page, onGo, onClose, onLogout }) {
  const { bottom } = useSafeAreaInsets()
  const items = visibleNav(user)
  const item = (i) => (
    <Pressable key={i.key} accessibilityRole="button" onPress={() => i.ready && onGo(i.key)} style={[st.item, page === i.key && st.active]}>
      <Icon name={i.icon} size={20} color={page === i.key ? theme.accent : theme.text3} />
      <Text style={[st.itemText, !i.ready && st.dim]}>{i.label}</Text>
      {!i.ready && <Text style={st.soon}>Soon</Text>}
    </Pressable>
  )
  return (
    <View style={st.root}>
        <View style={[st.panel, { paddingBottom: 12 + bottom }]}>
          <View style={st.logo}>
            <Text style={st.logoText}>Capistat</Text>
            <Pressable accessibilityLabel="Close menu" onPress={onClose} hitSlop={12}><Icon name="X" size={20} color={theme.text3} /></Pressable>
          </View>
          <ScrollView>
            {SECTIONS.map((s) => {
              const list = items.filter((i) => i.section === s)
              return list.length ? <View key={s || 'main'}>{s && <Text style={st.section}>{s}</Text>}{list.map(item)}</View> : null
            })}
          </ScrollView>
          <View style={st.foot}>
            {items.filter((i) => i.section === 'footer').map(item)}
            <Pressable accessibilityRole="button" onPress={() => { onClose(); confirmLogout(onLogout) }} style={st.item}>
              <Icon name="LogOut" size={20} color={theme.red} />
              <Text style={[st.itemText, { color: theme.red }]}>Log out</Text>
            </Pressable>
          </View>
        </View>
        <Pressable accessibilityLabel="Close menu" style={st.backdrop} onPress={onClose} />
      </View>
  )
}

const st = createStyles((theme) => ({
  root: { flex: 1, flexDirection: 'row' },
  panel: { width: 290, backgroundColor: theme.bg2, paddingTop: 36, paddingBottom: 12, paddingHorizontal: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  logo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 16 },
  logoText: { fontSize: 22, fontWeight: '800', color: theme.text },
  section: { fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', color: theme.text3, paddingHorizontal: 12, paddingTop: 16, paddingBottom: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingHorizontal: 12, borderRadius: 14 },
  active: { backgroundColor: theme.accentGlow },
  itemText: { flex: 1, fontSize: 15, fontWeight: '600', color: theme.text },
  dim: { color: theme.text3 },
  soon: { fontSize: 10, fontWeight: '700', color: theme.text3, backgroundColor: theme.bg3, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden' },
  foot: { borderTopWidth: 1, borderTopColor: theme.border, paddingTop: 8 }
}))
