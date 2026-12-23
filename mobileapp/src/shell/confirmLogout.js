import { Alert } from 'react-native'

export const confirmLogout = (onLogout) => Alert.alert('Log out?', 'You will need to sign in again.', [
  { text: 'Cancel', style: 'cancel' },
  { text: 'Log out', style: 'destructive', onPress: onLogout }
])
