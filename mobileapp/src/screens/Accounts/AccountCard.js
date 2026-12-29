import { Pressable, Text, View } from 'react-native'
import { Icon } from '../../kit'
import { formatAmount } from '../../format'
import { cardFacts, cardGradient, isActive, missingDigits, nameOf, showsChip, typeName } from '../../accountsLogic'
import { createStyles, theme } from '../../theme'

// One account as a card, like the web: the bank's colour (or the Settings colour), a gold chip, the balance.
export default function AccountCard({ account, onPress }) {
  const facts = cardFacts(account, formatAmount)
  const active = isActive(account)
  const look = cardGradient(account.name, theme.accent, !active)
  const Wrap = onPress ? Pressable : View
  const wrapProps = onPress ? { accessibilityRole: 'button', accessibilityLabel: nameOf(account), onPress, style: ({ pressed }) => [st.card, look, pressed && st.pressed] } : { style: [st.card, look] }
  return (
    <Wrap {...wrapProps}>
      <View style={st.top}>
        <View style={st.flex}>
          <Text style={st.name} numberOfLines={1}>{nameOf(account)}</Text>
          <Text style={st.type}>{active ? typeName(account) : `${typeName(account)} · Inactive`}</Text>
        </View>
        {Number(account.isDefault) === 1 ? <View style={st.tag}><Icon name="Star" size={12} color="#fff" /><Text style={st.tagText}>Default</Text></View> : null}
      </View>
      <View style={st.mid}>
        {showsChip(account) ? <View style={st.chip}><View style={st.line} /></View> : null}
        {account.accountNumber ? <Text style={st.digits}>{`•••• ${account.accountNumber}`}</Text> : null}
        {missingDigits(account) ? <View style={st.warn}><Text style={st.warnText}>Add last 4 digits</Text></View> : null}
      </View>
      <View style={st.bottom}>
        <View style={st.flex}>
          <Text style={st.caption}>{facts.caption}</Text>
          <Text style={st.amount} numberOfLines={1} adjustsFontSizeToFit>{formatAmount(facts.amount)}</Text>
        </View>
        {facts.lines.length ? <View style={st.facts}>{facts.lines.map((l) => <Text key={l} style={st.fact}>{l}</Text>)}</View> : null}
      </View>
      {facts.used !== null ? <View style={st.bar}><View style={[st.fill, { width: `${facts.used * 100}%` }]} /></View> : null}
    </Wrap>
  )
}

const st = createStyles(() => ({
  card: { minHeight: 160, borderRadius: 20, padding: 16 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  flex: { flex: 1, minWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  name: { fontSize: 16, fontWeight: '700', color: '#fff' },
  type: { fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  tagText: { fontSize: 12, fontWeight: '700', color: '#fff' },
  mid: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 28, marginTop: 'auto', paddingTop: 12, marginBottom: 8 },
  chip: { width: 32, height: 24, borderRadius: 5, backgroundColor: '#E3B54A', borderWidth: 1, borderColor: 'rgba(0,0,0,0.18)', justifyContent: 'center' },
  line: { height: 1, backgroundColor: 'rgba(0,0,0,0.25)' },
  digits: { fontSize: 14, fontWeight: '600', letterSpacing: 2, color: '#fff' },
  warn: { backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  warnText: { fontSize: 12, fontWeight: '700', color: '#b45309' },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  caption: { fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  amount: { fontSize: 24, fontWeight: '700', color: '#fff' },
  facts: { alignItems: 'flex-end' },
  fact: { fontSize: 12, color: 'rgba(255,255,255,0.9)' },
  bar: { height: 6, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.25)', marginTop: 8, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: '#fff' }
}))
