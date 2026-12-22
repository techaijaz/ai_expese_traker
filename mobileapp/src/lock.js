import * as LocalAuthentication from 'expo-local-authentication'
import * as SecureStore from 'expo-secure-store'
import { parseSettings } from './lockPolicy'

const KEY = 'capistat_lock'

export const loadLock = async () => parseSettings(await SecureStore.getItemAsync(KEY))
export const saveLock = (settings) => SecureStore.setItemAsync(KEY, JSON.stringify(settings))

// Android pauses the app while its own pop-ups (fingerprint, SMS permission) are open.
// That must not count as the person leaving, so those calls run inside withoutLock.
let paused = false
export const lockPaused = () => paused
export async function withoutLock(fn) {
  paused = true
  try {
    return await fn()
  } finally {
    setTimeout(() => { paused = false }, 1000) // the "back in front" event can arrive just after
  }
}

export async function canLock() {
  return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE
}

// Fingerprint or face, with the phone's PIN / pattern as the fallback.
export const authenticate = (promptMessage) => withoutLock(() => LocalAuthentication.authenticateAsync({ promptMessage }))
