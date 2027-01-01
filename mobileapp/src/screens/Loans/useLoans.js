import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, DeviceEventEmitter } from 'react-native'
import { ENTRY_SAVED, withTimeout } from '../../entryLogic'
import { lockPaused } from '../../lock'
import { api } from '../../session'

// One GET that reloads when the app comes back and after any entry or payment. `data` is undefined until the first answer
// and stays as it was when a refresh fails (with `error` set). Loads overlap, so only the newest answer counts. With no
// `path` nothing is loaded. A new path starts again from undefined, so one loan's numbers never show under another's name.
function useGet(path, fallback) {
  const [state, setState] = useState({ path: '', data: undefined, error: '' })
  const newest = useRef(0)

  const load = useCallback(async () => {
    if (!path) return
    const mine = ++newest.current
    try {
      const data = await withTimeout(api.request('GET', path))
      if (mine === newest.current) setState({ path, data, error: '' })
    } catch (err) {
      if (mine === newest.current) setState((s) => ({ path, data: s.path === path ? s.data : undefined, error: err?.message || fallback }))
    }
  }, [path, fallback])

  useEffect(() => {
    load()
    if (!path) return undefined
    const app = AppState.addEventListener('change', (next) => next === 'active' && !lockPaused() && load())
    const saved = DeviceEventEmitter.addListener(ENTRY_SAVED, load)
    return () => { app.remove(); saved.remove() }
  }, [load, path])

  const mine = state.path === path
  return { data: mine ? state.data : undefined, error: mine ? state.error : '', load }
}

/** The people (lend and borrow) and the bank loans load, fail and retry on their own. */
export const useParties = () => useGet('/parties', 'Could not load the people.')
export const useBankLoans = () => useGet('/formal-loans', 'Could not load your bank loans.')
/** One loan with its EMI list: { loan, schedule }. */
export const useLoanDetail = (id) => useGet(id ? `/formal-loans/${id}` : '', 'Could not load this loan.')
