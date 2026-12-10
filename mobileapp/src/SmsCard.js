import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, Switch, Text, View } from 'react-native'
import SmsCapture from '../modules/sms-capture'
import { Button, colors } from './ui'

const SAMPLE = ['VM-HDFCBK', 'Rs.1.00 debited from your account for UPI payment to Capistat Test. This is a sample message.']

export default function SmsCard() {
  const [enabled, setEnabled] = useState(() => SmsCapture?.isEnabled() ?? false)
  const [items, setItems] = useState([])
  const [unrestricted, setUnrestricted] = useState(true)

  const refresh = useCallback(() => {
    if (!SmsCapture) return
    setItems(JSON.parse(SmsCapture.history()))
    setUnrestricted(SmsCapture.isBatteryUnrestricted())
  }, [])

  useEffect(() => {
    refresh()
    // messages are sent in the background, so look again every few seconds while this is open
    const timer = setInterval(refresh, 3000)
    return () => clearInterval(timer)
  }, [refresh])

  if (!SmsCapture) return <Text style={st.body}>This APK is older than automatic entry. Install the new build.</Text>

  const toggle = (value) => {
    SmsCapture.setEnabled(value)
    setEnabled(value)
  }

  return (
    <View>
      <View style={st.row}>
        <Text style={st.body}>Add bank messages automatically</Text>
        <Switch value={enabled} onValueChange={toggle} accessibilityLabel="Add bank messages automatically" />
      </View>
      <Text style={st.hint}>Only messages that look like a bank or UPI transaction are sent. OTPs and chats stay on your phone. Approve entries from the bell in the web app.</Text>

      <Button ghost title="Send a test message" onPress={() => { SmsCapture.test(...SAMPLE); refresh() }} />
      {!unrestricted && (
        <>
          <Text style={st.hint}>Battery saving can delay messages. Choose "All apps", find Capistat and select "Don't optimize".</Text>
          <Button ghost title="Open battery settings" onPress={() => SmsCapture.openBatterySettings()} />
        </>
      )}

      <Text style={st.title}>Recent messages</Text>
      {items.length === 0 && <Text style={st.hint}>Nothing yet.</Text>}
      {items.map((item) => (
        <View key={item.id} style={st.item}>
          <View style={st.itemMain}>
            <Text style={st.sender}>{item.sender}</Text>
            <Text style={st.time}>{new Date(item.time).toLocaleString()}</Text>
          </View>
          <View style={st.itemEnd}>
            <Text style={st.sender}>{item.amount}</Text>
            <Text style={[st.time, item.status === 'added' && st.good, /fail|sign in/.test(item.status) && st.bad]}>{item.status}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  body: { color: colors.ink, flexShrink: 1, lineHeight: 21 },
  hint: { color: colors.mute, fontSize: 13, lineHeight: 19, marginTop: 8 },
  title: { fontWeight: '700', color: colors.ink, marginTop: 18 },
  item: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.line },
  itemMain: { flexShrink: 1 },
  itemEnd: { alignItems: 'flex-end' },
  sender: { color: colors.ink, fontWeight: '600' },
  time: { color: colors.mute, fontSize: 12 },
  good: { color: colors.good },
  bad: { color: colors.bad }
})
