import { useCallback, useEffect, useState } from 'react'
import { AppState, Linking, PermissionsAndroid, Text, View } from 'react-native'
import { Card } from '../../kit'
import Icon from '../../kit/Icon'
import { withoutLock } from '../../lock'
import SmsCard from '../../SmsCard'
import { createStyles, theme } from '../../theme'
import { Button } from '../../ui'

const SMS = [PermissionsAndroid.PERMISSIONS.RECEIVE_SMS, PermissionsAndroid.PERMISSIONS.READ_SMS]

export default function SmsAccessCard() {
  const [granted, setGranted] = useState(null)
  const [blocked, setBlocked] = useState(false)
  const check = useCallback(async () => {
    const results = await Promise.all(SMS.map((p) => PermissionsAndroid.check(p)))
    setGranted(results.every(Boolean))
  }, [])

  // Read the permission when the card opens, and again when the person returns from Android settings
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    check()
    // the person may have changed the permission in Android settings
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check())
    return () => sub.remove()
  }, [check])

  const allow = async () => {
    const result = await withoutLock(() => PermissionsAndroid.requestMultiple(SMS))
    const values = Object.values(result)
    setGranted(values.every((v) => v === PermissionsAndroid.RESULTS.GRANTED))
    setBlocked(values.includes(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN))
  }

  return (
    <Card>
      <Text style={st.heading}>SMS access</Text>
      {granted === null ? <Text style={st.body}>Checking…</Text> : granted ? (
        <>
          <View style={st.allowed}><Icon name="Check" size={16} color={theme.green} /><Text style={[st.body, st.good]}>Allowed</Text></View>
          <SmsCard />
        </>
      ) : (
        <>
          <Text style={st.body}>Capistat needs this to add expenses from your bank messages, so you do not have to type them.</Text>
          <Button title="Allow SMS access" onPress={allow} />
          <Text style={st.hint}>
            {blocked ? 'Android has blocked the request. ' : 'No pop-up, or the permission is greyed out? '}
            {'Open app settings, tap ⋮ at the top right, choose "Allow restricted settings", then allow SMS under Permissions.'}
          </Text>
          <Button ghost title="Open app settings" onPress={() => Linking.openSettings()} />
        </>
      )}
    </Card>
  )
}

const st = createStyles((theme) => ({
  heading: { fontSize: 17, fontWeight: '700', color: theme.text, marginBottom: 6 },
  body: { color: theme.text, lineHeight: 21, marginBottom: 6 },
  allowed: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  good: { color: theme.green },
  hint: { color: theme.text3, fontSize: 13, lineHeight: 18, marginTop: 10 }
}))
