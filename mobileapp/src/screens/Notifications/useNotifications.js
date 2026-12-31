import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, DeviceEventEmitter } from 'react-native'
import { ENTRY_SAVED, withTimeout } from '../../entryLogic'
import { lockPaused } from '../../lock'
import { api } from '../../session'

// The bell's list and its unread count. `list` is undefined until the first answer; a failed load keeps what was
// there and sets `error`. Loads overlap (opening the sheet, coming back to the app), so only the newest answer counts.
export default function useNotifications() {
  const [state, setState] = useState({ list: undefined, unread: 0, error: '' })
  const newest = useRef(0)

  const load = useCallback(async () => {
    const mine = ++newest.current
    try {
      const data = await withTimeout(api.request('GET', '/notifications'))
      if (mine === newest.current) setState({ list: data?.notifications ?? [], unread: Number(data?.unreadCount) || 0, error: '' })
    } catch (err) {
      if (mine === newest.current) setState((s) => ({ ...s, error: err?.message || 'Could not load notifications.' }))
    }
  }, [])

  useEffect(() => {
    load()
    // a new bank SMS may have arrived while the app was away; not while the fingerprint prompt is open
    const app = AppState.addEventListener('change', (next) => next === 'active' && !lockPaused() && load())
    const saved = DeviceEventEmitter.addListener(ENTRY_SAVED, load)
    return () => { app.remove(); saved.remove() }
  }, [load])

  return { ...state, load }
}
