import { useMemo } from 'react'
import { useColorScheme } from 'react-native'
import { setLook } from './lookState'
import { modeFor, palette } from './palette'

// The colours for the signed-in person's saved Theme and Accent ("system" follows the phone). Nobody signed in: light and orange.
// Call it in the top component, before anything draws: the screens below read the look it sets.
export function useLook(user) {
  const phone = useColorScheme()
  const { theme, accentColor } = user?.settings || {}
  const look = useMemo(() => palette(modeFor(theme, phone), accentColor), [theme, accentColor, phone])
  setLook(look)
  return look
}
