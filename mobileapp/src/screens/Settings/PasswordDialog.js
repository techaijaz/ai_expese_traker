import { useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { checkPassword, liveCheck } from '../../passwordRules'
import { createStyles, theme } from '../../theme'
import { Field } from '../../ui'

// Centred dialog: title, text, fields, Cancel and a confirm button. `onSubmit(values)` returns an error text or '' when done.
function Dialog({ title, text, fields, confirmLabel, danger, onSubmit, onCancel }) {
  const [values, setValues] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const live = liveCheck({ next: values.next, confirm: values.confirm }, { google: true })

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      setError(await onSubmit(values))
    } catch (e) {
      setError(e.message || 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => !busy && onCancel()} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={st.root}>
        <Pressable accessibilityLabel="Close" style={st.backdrop} onPress={() => !busy && onCancel()} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={st.center}>
          <View style={st.card}>
            <Text style={st.title}>{title}</Text>
            <Text style={st.text}>{text}</Text>
            {fields.map(([key, label, placeholder]) => (
              <View key={key}>
                <Field label={label} placeholder={placeholder} secureTextEntry value={values[key] || ''} editable={!busy} onChangeText={(v) => setValues({ ...values, [key]: v })} />
                {key === 'confirm' && live.confirm ? <Text style={st.liveBad}>{live.confirm}</Text> : null}
                {key === 'confirm' && live.match ? <Text style={st.liveGood}>Passwords match</Text> : null}
              </View>
            ))}
            {error ? <Text style={st.error}>{error}</Text> : null}
            <View style={st.buttons}>
              <Pressable accessibilityRole="button" disabled={busy} onPress={onCancel} style={[st.button, st.cancel]}><Text style={st.cancelText}>Cancel</Text></Pressable>
              <Pressable accessibilityRole="button" disabled={busy} onPress={submit} style={[st.button, { backgroundColor: danger ? theme.red : theme.accent }, st.confirm]}>
                {busy ? <ActivityIndicator color="#fff" /> : <Text style={st.confirmText}>{confirmLabel}</Text>}
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  )
}

// Asks for the password before something that cannot be undone. onConfirm(password) rejects with the server's message on a wrong password.
export function PasswordDialog({ title, text, confirmLabel, danger, onConfirm, onCancel }) {
  return (
    <Dialog
      title={title} text={text} confirmLabel={confirmLabel} danger={danger} onCancel={onCancel}
      fields={[['password', 'Authorization Password', 'Enter your password to proceed']]}
      onSubmit={async ({ password }) => {
        if (!password) return 'Please enter your password'
        await onConfirm(password)
        return ''
      }}
    />
  )
}

// For a Google-only account that has no password yet: set one first (same rules as Change password).
export function SetPasswordDialog({ onConfirm, onCancel }) {
  return (
    <Dialog
      title="Establish Security Key" confirmLabel="Set Password & Proceed" onCancel={onCancel}
      text="To authorize administrative protocols like data purging, you must establish a local account password."
      fields={[['next', 'New Account Password', 'Min. 8 characters'], ['confirm', 'Confirm Password', 'Repeat password']]}
      onSubmit={async ({ next = '', confirm = '' }) => {
        const found = checkPassword({ next, confirm }, { google: true })
        if (found.next || found.confirm) return found.next || found.confirm
        await onConfirm(next)
        return ''
      }}
    />
  )
}

const st = createStyles((theme) => ({
  root: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  center: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  card: { backgroundColor: theme.bg2, borderRadius: 28, padding: 22 },
  title: { fontSize: 22, fontWeight: '800', color: theme.text, textAlign: 'center' },
  text: { fontSize: 14, lineHeight: 20, color: theme.text2, textAlign: 'center', marginTop: 8, marginBottom: 18 },
  liveBad: { fontSize: 13, fontWeight: '700', color: theme.red, marginBottom: 10 },
  liveGood: { fontSize: 13, fontWeight: '700', color: theme.green, marginBottom: 10 },
  error: { fontSize: 13, fontWeight: '700', color: theme.red, marginBottom: 10 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { minHeight: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  cancel: { flex: 1, borderWidth: 1, borderColor: theme.border },
  cancelText: { fontWeight: '700', color: theme.text2 },
  confirm: { flex: 1.5 },
  confirmText: { fontWeight: '700', color: '#fff', textAlign: 'center' }
}))
