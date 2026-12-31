import { useCallback, useEffect, useState } from 'react'
import { AppState, DeviceEventEmitter } from 'react-native'
import { ENTRY_SAVED } from '../../entryLogic'
import { lockPaused } from '../../lock'
import { api } from '../../session'

// The same calls as the web Dashboard. Each answer arrives and fails on its own:
// a value, an Error, or undefined while it is still loading.
const REQUESTS = {
  accounts: '/accounts',
  overview: '/reports/overview',
  categories: '/reports/categories',
  networth: '/net-worth',
  recent: '/reports/recent',
  upcoming: '/reports/upcoming',
  budgets: '/budget/performance'
}

export default function useDashboardData() {
  const [data, setData] = useState({})
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick((t) => t + 1), [])

  useEffect(() => {
    let cancelled = false
    Object.entries(REQUESTS).forEach(async ([key, path]) => {
      let value
      try {
        value = await api.request('GET', path)
        if (key === 'categories') value = value?.categories
        if (key !== 'overview' && key !== 'networth') value = Array.isArray(value) ? value : []
      } catch (e) {
        value = e instanceof Error ? e : new Error(String(e))
      }
      if (!cancelled) setData((current) => ({ ...current, [key]: value }))
    })
    return () => { cancelled = true }
  }, [tick])

  // fresh numbers when the person comes back to the app
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && !lockPaused() && reload())
    const saved = DeviceEventEmitter.addListener(ENTRY_SAVED, reload) // a new entry changes every number here
    return () => { sub.remove(); saved.remove() }
  }, [reload])

  return { data, reload }
}
