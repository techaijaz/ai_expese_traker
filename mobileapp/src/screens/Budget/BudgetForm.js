import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native'
import { categoryOptions, emptyForm, failure, formFrom, saveRequest, unchanged, validate } from '../../budgetLogic'
import Sheet from '../../kit/Sheet'
import { PickerSheet } from '../../kit/settings'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { runAction } from '../Accounts/runAction'

// Add a budget (pick a category) or edit one (its category stays). The server decides what is allowed
// (an expense category nobody else's budget already counts), and the list greys out the ones it will refuse.
export default function BudgetForm({ visible, row, rows, onClose, onSaved }) {
  const [form, setForm] = useState(emptyForm)
  const [categories, setCategories] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pressed = useRef(false)

  // a fresh form each time the sheet opens
  useEffect(() => {
    if (!visible) return undefined
    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled) return
      setForm(row ? formFrom(row) : emptyForm())
      setError('')
    })
    if (!row) {
      api.request('GET', '/categories')
        .then((res) => { if (!cancelled) setCategories((res?.grouped || res || {}).EXPENSE || []) })
        .catch(() => { if (!cancelled) setCategories(null) })
    }
    return () => { cancelled = true }
  }, [visible, row])

  const problem = validate(form, { editing: Boolean(row) })
  const nothing = row && !problem && unchanged(form, row)
  const options = Array.isArray(categories) ? categoryOptions(categories, rows) : []

  const save = async () => {
    if (pressed.current || problem) return
    if (nothing) return onClose()
    pressed.current = true
    setBusy(true)
    setError('')
    const result = await runAction(saveRequest(form, row), true, 'Budget')
    pressed.current = false
    setBusy(false)
    if (result.ok) onSaved()
    else setError(result.message || failure({}))
  }

  return (
    <Sheet visible={visible} onClose={onClose} label={row ? 'edit budget' : 'add budget'} busy={busy}
      footer={<Pressable accessibilityRole="button" disabled={busy || Boolean(problem)} onPress={save} style={({ pressed: p }) => [st.go, (busy || problem) && st.off, p && st.pressed]}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={st.goText}>{row ? 'Save' : 'Add budget'}</Text>}</Pressable>}>
      <Text style={st.title}>{row ? 'Edit budget' : 'Add budget'}</Text>
      <Text style={st.label}>Category</Text>
      {row ? (
        <View style={st.fixed}><Text style={st.fixedText}>{row.categoryName}</Text></View>
      ) : categories === undefined ? (
        <View accessibilityLabel="Loading" style={st.loading} />
      ) : categories === null ? (
        <Text style={st.error}>Could not load the categories. Close this and try again.</Text>
      ) : (
        <PickerSheet full title="Category" placeholder="Choose a category" searchable value={form.categoryId} options={options} onChange={(v) => setForm({ ...form, categoryId: v })} />
      )}
      <Text style={st.note}>Spending in its subcategories counts too, so a category and its subcategory cannot both have a budget.</Text>
      <Text style={st.label}>Monthly limit</Text>
      <TextInput style={st.input} accessibilityLabel="Monthly limit" keyboardType="decimal-pad" placeholder="0" placeholderTextColor={theme.text3} value={form.amount} editable={!busy} onChangeText={(v) => setForm({ ...form, amount: v })} />
      <Text style={st.label}>Notes <Text style={st.optional}>(optional)</Text></Text>
      <TextInput style={[st.input, st.notes]} accessibilityLabel="Notes" multiline maxLength={250} value={form.notes} editable={!busy} onChangeText={(v) => setForm({ ...form, notes: v })} />
      {error ? <Text accessibilityRole="alert" style={st.error}>{error}</Text> : null}
      {!error && form.amount && problem && !(row && problem === 'Choose a category.') ? <Text style={st.hint}>{problem}</Text> : null}
    </Sheet>
  )
}

const st = createStyles((theme) => ({
  title: { fontSize: 20, fontWeight: '700', color: theme.text },
  label: { fontSize: 14, fontWeight: '700', color: theme.text, marginTop: 16, marginBottom: 6 },
  optional: { fontWeight: '400', color: theme.text3, fontSize: 12 },
  note: { fontSize: 13, color: theme.text2, marginTop: 10, lineHeight: 19 },
  fixed: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg3 },
  fixedText: { fontSize: 16, color: theme.text2 },
  loading: { height: 52, borderRadius: 14, backgroundColor: theme.bg3 },
  input: { minHeight: 52, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.bg2, fontSize: 16, color: theme.text },
  notes: { minHeight: 80, paddingTop: 12, textAlignVertical: 'top' },
  error: { fontSize: 14, color: theme.red, marginTop: 12 },
  hint: { fontSize: 13, color: theme.text3, marginTop: 10 },
  go: { minHeight: 52, marginTop: 12, borderRadius: 999, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  goText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  off: { opacity: 0.45 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] }
}))
