import * as SecureStore from 'expo-secure-store'
import SmsCapture from '../modules/sms-capture'
import { createApi } from './api'
import { API_URL } from './config'

// The native SMS sender gets a copy of the tokens whenever the sign-in is saved or read.
const share = (raw) => {
  if (!raw) return SmsCapture?.clear()
  const { accessToken, refreshToken } = JSON.parse(raw)
  SmsCapture?.configure(API_URL, accessToken, refreshToken)
}

const store = {
  getItemAsync: async (key) => {
    const raw = await SecureStore.getItemAsync(key)
    if (raw) share(raw)
    return raw
  },
  setItemAsync: async (key, value) => {
    await SecureStore.setItemAsync(key, value)
    share(value)
  },
  deleteItemAsync: async (key) => {
    share(null)
    await SecureStore.deleteItemAsync(key)
  }
}

export const api = createApi({ baseUrl: API_URL, fetch: (...args) => fetch(...args), store })
