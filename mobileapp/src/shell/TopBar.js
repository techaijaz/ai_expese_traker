import { useState } from 'react'
import { Image, Pressable, Text, View } from 'react-native'
import { API_URL } from '../config'
import { avatarUrl } from '../passwordRules'
import { createStyles, theme } from '../theme'
import { Icon } from '../kit'
import { badgeText } from '../notifyLogic'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// Same rule as the web header: the home page greets, the others name themselves
export function heading(page, user, now = new Date()) {
  if (page.key !== 'dashboard') return { title: page.label, sub: '' }
  const h = now.getHours()
  return {
    title: `Good ${h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}${user?.firstName ? `, ${user.firstName}` : ''}`,
    sub: `${DAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`
  }
}

// The AI assistant is drawn as on the web and does nothing yet; the bell opens the notifications, the avatar its menu
export default function TopBar({ page, user, unread = 0, onBell, onAvatar }) {
  const { title, sub } = heading(page, user)
  const [brokenUrl, setBrokenUrl] = useState(null) // the address that failed, so a new photo is tried again
  const photo = avatarUrl(user?.avatar, API_URL)
  const initials = ((user?.firstName?.[0] || '') + (user?.lastName?.[0] || '')).toUpperCase() || '?'
  return (
    <View style={st.bar}>
      <View style={st.text}>
        <Text style={st.title} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={st.sub} numberOfLines={1}>{sub}</Text> : null}
      </View>
      <View style={st.icon}><Icon name="Bot" size={20} color={theme.text2} /></View>
      <Pressable accessibilityRole="button" accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} onPress={onBell} style={st.icon}>
        <Icon name="Bell" size={20} color={theme.text2} />
        {unread > 0 ? <View style={st.badge}><Text style={st.badgeText}>{badgeText(unread)}</Text></View> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Account menu" onPress={onAvatar} style={st.avatar}>{photo && brokenUrl !== photo ? <Image source={{ uri: photo }} style={st.photo} onError={() => setBrokenUrl(photo)} /> : <Text style={st.initials}>{initials}</Text>}</Pressable>
    </View>
  )
}

const st = createStyles((theme) => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: theme.bg2, borderBottomWidth: 1, borderBottomColor: theme.border },
  text: { flex: 1, minWidth: 0 },
  title: { fontSize: 20, fontWeight: '800', color: theme.text },
  sub: { fontSize: 13, color: theme.text3 },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 40, height: 40, borderRadius: 16, overflow: 'hidden', backgroundColor: theme.accent, alignItems: 'center', justifyContent: 'center' },
  photo: { width: 40, height: 40 },
  badge: { position: 'absolute', top: 2, right: 0, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: theme.red, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: theme.bg2 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  initials: { color: '#fff', fontSize: 12, fontWeight: '900' }
}))
