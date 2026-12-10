import * as SecureStore from 'expo-secure-store'
import { createApi } from './api'
import { API_URL } from './config'

export const api = createApi({ baseUrl: API_URL, fetch: (...args) => fetch(...args), store: SecureStore })
