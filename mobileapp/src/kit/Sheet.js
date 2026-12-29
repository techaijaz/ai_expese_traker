import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { createStyles } from '../theme'

// A sheet from the bottom. The Android back button closes it before anything behind it (Modal's onRequestClose).
// `footer` stays pinned under the scrolling part (a Save button above the keyboard); `busy` blocks closing while a request is in flight.
export default function Sheet({ visible, onClose, label, children, footer, busy }) {
  const close = () => { if (!busy) onClose() }
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <SafeAreaProvider>
        <Body onClose={close} label={label} footer={footer}>{children}</Body>
      </SafeAreaProvider>
    </Modal>
  )
}

function Body({ onClose, label, children, footer }) {
  const { bottom } = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView behavior="padding" style={st.root}>
      <Pressable accessibilityLabel={`Close ${label}`} style={st.backdrop} onPress={onClose} />
      <View style={[st.sheet, { paddingBottom: 16 + bottom }]}>
        <View style={st.grab} />
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={st.scroll}>{children}</ScrollView>
        {footer}
      </View>
    </KeyboardAvoidingView>
  )
}

const st = createStyles((theme) => ({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { flexShrink: 1, maxHeight: '85%', backgroundColor: theme.bg2, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, paddingHorizontal: 20 },
  scroll: { flexShrink: 1 },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 9, backgroundColor: theme.bg4, marginBottom: 14 }
}))
