import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Image, Text, View } from 'react-native'
import { API_URL } from '../../config'
import { Card } from '../../kit'
import { Notice } from '../../kit/settings'
import { withoutLock } from '../../lock'
import { avatarUrl, checkPassword, liveCheck } from '../../passwordRules'
import { api } from '../../session'
import { createStyles } from '../../theme'
import { Button, Field } from '../../ui'

const MAX_PHOTO = 2 * 1024 * 1024 // the server refuses bigger pictures

const initialsOf = (user) => ((user?.firstName?.[0] || '') + (user?.lastName?.[0] || '')).toUpperCase() || '?'

// Photo, name, email, and the change/set password form. Same texts as the web's UserIdentity.
export default function ProfileCard({ user, onUser }) {
  const [form, setForm] = useState(null) // null while the form is closed
  const [errors, setErrors] = useState({})
  const [msg, setMsg] = useState(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [brokenPhoto, setBrokenPhoto] = useState(false)
  const hasPassword = !!user?.hasPassword // the web keys this off loginMethod, which is 'google' for anyone with a linked Google account
  const needsPassword = !user?.hasPassword && !!user?.googleId
  const photo = avatarUrl(user?.avatar, API_URL)

  const merge = async (patch) => {
    const next = await api.updateUser(patch)
    if (next) onUser(next)
  }

  // `launch` is the gallery or the camera picker; both give the same result
  const changePhoto = async (launch = ImagePicker.launchImageLibraryAsync) => {
    setMsg(null)
    try {
      const pick = await withoutLock(() => launch({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5 }))
      if (pick.canceled) return
      const asset = pick.assets[0]
      if (asset.fileSize && asset.fileSize > MAX_PHOTO) {
        setMsg({ text: 'That photo is bigger than 2 MB. Pick a smaller one.', tone: 'error' })
        return
      }
      setUploading(true)
      const body = new FormData()
      body.append('avatar', { uri: asset.uri, name: 'avatar.jpg', type: asset.mimeType || 'image/jpeg' })
      const { avatar } = await api.upload('/users/avatar', body)
      setBrokenPhoto(false)
      await merge({ avatar })
      setMsg({ text: 'Avatar updated!', tone: 'ok' })
    } catch (e) {
      setMsg({ text: e.message || 'Avatar upload failed', tone: 'error' })
    } finally {
      setUploading(false)
    }
  }

  const savePassword = async () => {
    const found = checkPassword(form, { google: !hasPassword })
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    setMsg(null)
    try {
      const payload = { newPassword: form.next }
      if (hasPassword && form.current) payload.oldPassword = form.current
      await api.changePassword(payload)
      await merge({ hasPassword: true })
      setForm(null)
      setMsg({ text: 'Password updated successfully!', tone: 'ok' })
    } catch (e) {
      const text = e.message || 'Update failed'
      if (/current password|old password/i.test(text)) setErrors({ current: 'Incorrect current password' })
      else if (/new password/i.test(text)) setErrors({ next: text })
      else setMsg({ text, tone: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const live = form ? liveCheck(form, { google: !hasPassword }) : {}
  const field = (key, label, placeholder) => {
    const text = live[key] || errors[key]
    return (
      <View>
        <Field label={label} placeholder={placeholder} secureTextEntry value={form[key]} onChangeText={(v) => setForm({ ...form, [key]: v })} />
        {text ? <Text style={st.error}>{text}</Text> : null}
        {key === 'confirm' && live.match && !text ? <Text style={st.good}>Passwords match</Text> : null}
      </View>
    )
  }

  return (
    <Card>
      <View style={st.top}>
        <View style={st.avatar}>
          {photo && !brokenPhoto ? <Image source={{ uri: photo }} style={st.photo} onError={() => setBrokenPhoto(true)} accessibilityLabel="Your photo" /> : <Text style={st.initials}>{initialsOf(user)}</Text>}
        </View>
        <View style={st.who}>
          <Text style={st.name} numberOfLines={1}>{user?.firstName} {user?.lastName}</Text>
          <Text style={st.email} numberOfLines={1}>{user?.email}</Text>
        </View>
      </View>
      <View style={st.buttons}>
        <View style={st.half}><Button ghost title="Change photo" busy={uploading} onPress={() => changePhoto()} /></View>
        <View style={st.half}><Button ghost title="Take photo" busy={uploading} onPress={() => changePhoto(ImagePicker.launchCameraAsync)} /></View>
      </View>
      <View style={[st.buttons, st.second]}>
        <View style={st.half}><Button ghost title={needsPassword ? 'Set password' : 'Change password'} onPress={() => { setErrors({}); setForm(form ? null : { current: '', next: '', confirm: '' }) }} /></View>
      </View>
      {needsPassword ? <Text style={st.hint}>You sign in with Google. Set a password to erase data or delete your account.</Text> : null}
      <Notice text={msg?.text} tone={msg?.tone} />
      {form ? (
        <View style={st.form}>
          {hasPassword ? field('current', 'Current Password', '••••••••') : null}
          {field('next', 'New Password', 'Min. 8 characters')}
          {field('confirm', 'Confirm New Password', '••••••••')}
          <View style={st.buttons}>
            <View style={st.half}><Button ghost title="Cancel" onPress={() => setForm(null)} /></View>
            <View style={st.half}><Button accent title="Save password" busy={saving} onPress={savePassword} /></View>
          </View>
        </View>
      ) : null}
    </Card>
  )
}

const st = createStyles((theme) => ({
  top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { width: 56, height: 56 },
  initials: { color: '#fff', fontSize: 18, fontWeight: '800' },
  who: { flex: 1, minWidth: 0 },
  name: { fontSize: 16, fontWeight: '700', color: theme.text },
  email: { fontSize: 13, color: theme.text3 },
  buttons: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  second: { marginTop: 10 },
  hint: { fontSize: 13, lineHeight: 18, color: theme.text2, marginTop: 10 },
  form: { marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: theme.border },
  error: { fontSize: 12, fontWeight: '700', color: theme.red, marginTop: -8, marginBottom: 10 },
  good: { fontSize: 12, fontWeight: '700', color: theme.green, marginTop: -8, marginBottom: 10 }
}))
