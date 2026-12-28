// Where styles read their colours from. The colours themselves are in palette.js, the current look in lookState.js.
import { StyleSheet } from 'react-native'
import { gradient, lazyStyles } from './lookState'

export { theme, tones } from './lookState'
// The orange gradient of buttons, in the accent's own colours
export const experimentalGradient = gradient

// `const st = createStyles((theme) => ({ ... }))`: like StyleSheet.create, but with the colours of the look in use
export const createStyles = (make) => lazyStyles(make, StyleSheet.create)
