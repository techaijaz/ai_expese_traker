import { Modal, Pressable, StatusBar, Text, View } from 'react-native'
import { Icon } from '../kit'
import { createStyles, theme } from '../theme'
import { menuHeader, menuItems } from './menuLogic'

// The small menu under the avatar. It only leads to places that already exist: Settings (and its look card) and Log out.
export default function AvatarMenu({ visible, user, onClose, onPick }) {
  const { name, email } = menuHeader(user)
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Close account menu" style={st.backdrop} onPress={onClose}>
        <View style={st.menu} onStartShouldSetResponder={() => true}>
          <View style={st.head}>
            <Text style={st.name} numberOfLines={1}>{name}</Text>
            {email && email !== name ? <Text style={st.email} numberOfLines={1}>{email}</Text> : null}
          </View>
          {menuItems().map((item) => (
            <Pressable key={item.key} accessibilityRole="button" onPress={() => onPick(item)} style={[st.item, item.danger && st.danger]}>
              <Icon name={item.icon} size={17} color={item.danger ? theme.red : theme.text2} />
              <Text style={[st.label, item.danger && { color: theme.red }]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  )
}

const st = createStyles((theme) => ({
  backdrop: { flex: 1 },
  // under the header: the status bar, then the bar itself
  menu: { position: 'absolute', right: 14, top: (StatusBar.currentHeight || 24) + 62, width: 244, backgroundColor: theme.bg2, borderRadius: 18, borderWidth: 1, borderColor: theme.border, overflow: 'hidden', boxShadow: theme.cardShadow },
  head: { paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border },
  name: { fontSize: 14, fontWeight: '800', color: theme.text },
  email: { fontSize: 12, color: theme.text3, marginTop: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 14 },
  danger: { borderTopWidth: 1, borderTopColor: theme.border },
  label: { fontSize: 14, fontWeight: '600', color: theme.text }
}))
