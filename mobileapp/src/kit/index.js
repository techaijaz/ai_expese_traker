import { Pressable, Switch, Text, View } from 'react-native'
import { createStyles, theme, tones } from '../theme'
import Icon from './Icon'
import { ICONS } from './icons'

export { Icon }

export function Card({ style, children }) {
  return <View style={[st.card, style]}>{children}</View>
}

// A card heading with an optional link on the right (drawn like the web, does nothing yet unless onPress is given)
export function Section({ title, note, aside, link, onLink }) {
  return (
    <View>
      <View style={st.head}>
        <Text style={st.title}>{title}</Text>
        {aside ? <Text style={st.aside}>{aside}</Text> : null}
        {link ? <Pressable onPress={onLink} hitSlop={8}><Text style={st.link}>{link}</Text></Pressable> : null}
      </View>
      {note ? <Text style={st.aside}>{note}</Text> : null}
    </View>
  )
}

// A list row: a square mark, two or three lines, something on the right
export function Row({ mark, tone = 'later', title, children, right, first, onPress }) {
  const t = tones[tone]
  const body = (
    <>
      <View style={[st.mark, { backgroundColor: t.bg }]}>{typeof mark === 'string' && ICONS[mark] ? <Icon name={mark} size={22} color={t.fg} /> : typeof mark === 'string' ? <Text style={[st.markText, { color: t.fg }]}>{mark}</Text> : mark}</View>
      <View style={st.rowMain}>
        <Text style={st.rowTitle} numberOfLines={1}>{title}</Text>
        {children}
      </View>
      {right}
    </>
  )
  if (!onPress) return <View style={[st.row, first && st.rowFirst]}>{body}</View>
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [st.row, first && st.rowFirst, pressed && st.rowPressed]}>
      {body}
    </Pressable>
  )
}

export function Pill({ tone = 'saved', children }) {
  const t = tones[tone]
  return <View style={[st.pill, { backgroundColor: t.bg }]}><Text style={[st.pillText, { color: t.fg }]}>{children}</Text></View>
}

export function Toggle({ value, onValueChange, label }) {
  return <Switch accessibilityLabel={label} value={value} onValueChange={onValueChange} trackColor={{ true: theme.accent }} />
}

// data is undefined while loading and an Error when the request failed, so a card never shows money it does not know about
export function PanelState({ data, what, onRetry, children }) {
  if (data instanceof Error) {
    return (
      <View style={st.failed}>
        <Text style={st.failedText}>Could not load {what}.</Text>
        <Pressable accessibilityRole="button" onPress={onRetry} style={st.retry}><Text style={st.retryText}>Try again</Text></Pressable>
      </View>
    )
  }
  if (data === undefined) return <View accessibilityLabel="Loading" style={st.loading} />
  return children(data)
}

export const st = createStyles((theme) => ({
  card: { backgroundColor: theme.bg2, borderRadius: theme.radius.card, borderWidth: 1, borderColor: theme.border, padding: 20, boxShadow: theme.cardShadow },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 },
  title: { fontSize: 20, fontWeight: '700', color: theme.text },
  aside: { fontSize: 14, color: theme.text3 },
  link: { fontSize: 14, fontWeight: '700', color: theme.link },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: theme.border },
  rowFirst: { borderTopWidth: 0 },
  rowPressed: { backgroundColor: theme.bg3 },
  mark: { width: 48, height: 48, borderRadius: theme.radius.tile, alignItems: 'center', justifyContent: 'center' },
  markText: { fontSize: 20, fontWeight: '700' },
  rowMain: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 16, fontWeight: '700', color: theme.text },
  pill: { alignSelf: 'flex-start', borderRadius: theme.radius.pill, paddingHorizontal: 14, paddingVertical: 6 },
  pillText: { fontSize: 13, fontWeight: '700' },
  failed: { paddingVertical: 16 },
  failedText: { fontSize: 13, color: theme.text2 },
  retry: { alignSelf: 'flex-start', marginTop: 8, borderWidth: 1, borderColor: theme.border, borderRadius: theme.radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  retryText: { fontSize: 12, fontWeight: '600', color: theme.text },
  loading: { marginTop: 12, height: 112, borderRadius: 16, backgroundColor: theme.bg3 }
}))
