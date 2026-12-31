import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, DeviceEventEmitter } from 'react-native'
import { budgetPath } from '../../budgetLogic'
import { ENTRY_SAVED, withTimeout } from '../../entryLogic'
import { lockPaused } from '../../lock'
import { api } from '../../session'

// One month's budgets. `rows` is undefined until that month answers (a month never shows the last one's rows) and stays
// as it was when a refresh fails, with `error` set. Loads overlap, so only the newest answer counts.
export default function useBudget(month) {
  const key = budgetPath(month)
  const [state, setState] = useState({ key: '', rows: undefined, error: '', failedKey: '' })
  const newest = useRef(0)

  const load = useCallback(async () => {
    const mine = ++newest.current
    try {
      const data = await withTimeout(api.request('GET', key))
      if (mine === newest.current) setState({ key, rows: Array.isArray(data) ? data : [], error: '', failedKey: '' })
    } catch (err) {
      if (mine === newest.current) setState((s) => ({ ...s, error: err?.message || 'Could not load your budgets.', failedKey: key }))
    }
  }, [key])

  useEffect(() => {
    load()
    const app = AppState.addEventListener('change', (next) => next === 'active' && !lockPaused() && load())
    const saved = DeviceEventEmitter.addListener(ENTRY_SAVED, load)
    return () => { app.remove(); saved.remove() }
  }, [load])

  const current = state.key === key
  // an error that belongs to another month is not this month's
  const error = state.failedKey === key ? state.error : ''
  return { rows: current ? state.rows : undefined, error, load }
}
