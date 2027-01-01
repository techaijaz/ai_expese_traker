import { DeviceEventEmitter, Platform, ToastAndroid } from 'react-native'
import { actionFailure } from '../../accountsLogic'
import { ENTRY_SAVED, withTimeout } from '../../entryLogic'
import { api } from '../../session'

// Sends one account request. A move repeated would move the money twice, so with no answer it says "check first"
// (repeatable false); a balance, a flag or a delete sets a value, so trying again is safe. The numbers everywhere
// refresh after a success and after an unknown result, never after a plain refusal.
export async function runAction(request, repeatable, where) {
  try {
    await withTimeout(api.request(request.method, request.path, request.body))
  } catch (err) {
    const message = actionFailure(err, repeatable, where)
    const unknown = !(Number(err?.status) >= 400 && Number(err?.status) < 500 && err.status !== 401)
    if (unknown) DeviceEventEmitter.emit(ENTRY_SAVED)
    return { ok: false, message }
  }
  DeviceEventEmitter.emit(ENTRY_SAVED) // outside the try: a failed refresh must never look like a failed action
  return { ok: true }
}

export const toast = (text) => { if (Platform.OS === 'android') ToastAndroid.show(text, text.length > 60 ? ToastAndroid.LONG : ToastAndroid.SHORT) }
