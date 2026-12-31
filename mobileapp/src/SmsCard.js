import { useCallback, useEffect, useState } from 'react'
import { AppState, Switch, Text, View } from 'react-native'
import SmsCapture from '../modules/sms-capture'
import { createStyles } from './theme'
import { Button } from './ui'

const SAMPLE = ['VM-HDFCBK', 'Rs.1.00 debited from your account for UPI payment to Capistat Test. This is a sample message.']

export default function SmsCard() {
  const [enabled, setEnabled] = useState(() => SmsCapture?.isEnabled() ?? false)
  const [unrestricted, setUnrestricted] = useState(() => SmsCapture?.isBatteryUnrestricted() ?? true)

  const refresh = useCallback(() => {
    if (!SmsCapture) return
    setUnrestricted(SmsCapture.isBatteryUnrestricted())
  }, [])

  useEffect(() => {
    // the person may change battery settings in Android and come back
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh())
    return () => sub.remove()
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
      <Text style={st.hint}>Only messages that look like a bank or UPI transaction are sent. OTPs and chats stay on your phone. Approve entries from the bell at the top of the app.</Text>

      <Button ghost title="Send a test message" onPress={() => { SmsCapture.test(...SAMPLE) }} />
      {!unrestricted && (
        <>
          <Text style={st.hint}>{'Battery saving can delay messages. Choose "All apps", find Capistat and select "Don\'t optimize".'}</Text>
          <Button ghost title="Open battery settings" onPress={() => SmsCapture.openBatterySettings()} />
        </>
      )}
    </View>
  )
}

const st = createStyles((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  body: { color: theme.text, flexShrink: 1, lineHeight: 21 },
  hint: { color: theme.text2, fontSize: 13, lineHeight: 19, marginTop: 8 }
}))
