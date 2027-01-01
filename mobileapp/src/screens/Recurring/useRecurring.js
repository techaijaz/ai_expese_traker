import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, DeviceEventEmitter } from 'react-native'
import { ENTRY_SAVED, withTimeout } from '../../entryLogic'
import { lockPaused } from '../../lock'
import { failure, payKey, payRequest } from '../../recurringLogic'
import { api } from '../../session'
import { runAction, toast } from '../Accounts/runAction'

// The rules. `rules` is undefined until the first answer and stays as it was when a refresh fails (with `error` set).
// Loads overlap, so only the newest answer counts.
export default function useRecurring() {
  const [state, setState] = useState({ rules: undefined, error: '' })
  const newest = useRef(0)

  const load = useCallback(async () => {
    const mine = ++newest.current
    try {
      const data = await withTimeout(api.request('GET', '/recurring'))
      if (mine === newest.current) setState({ rules: Array.isArray(data) ? data : [], error: '' })
    } catch (err) {
      if (mine === newest.current) setState((s) => ({ ...s, error: err?.message || 'Could not load your repeating payments.' }))
    }
  }, [])

  useEffect(() => {
    load()
    const app = AppState.addEventListener('change', (next) => next === 'active' && !lockPaused() && load())
    const saved = DeviceEventEmitter.addListener(ENTRY_SAVED, load)
    return () => { app.remove(); saved.remove() }
  }, [load])

  return { ...state, load }
}

// "Add now" / "Mark paid". A refusal is the usual case for an automatic rule (its account was short), so the server's
// words are kept per rule and date (payKey) to show under that row, and gone once the rule moves on. The server refuses a date that is no longer the rule's own, so a
// repeated press cannot add twice.
export function usePay() {
  const [busyId, setBusyId] = useState('')
  const [errors, setErrors] = useState({})
  const pressed = useRef(false)

  const pay = useCallback(async (rule) => {
    if (pressed.current) return false
    pressed.current = true
    setBusyId(payKey(rule))
    setErrors((e) => ({ ...e, [payKey(rule)]: '' }))
    const result = await runAction(payRequest(rule), true, 'Recurring')
    pressed.current = false
    setBusyId('')
    if (result.ok) toast(`${rule.title} added`)
    else setErrors((e) => ({ ...e, [payKey(rule)]: result.message || failure({}, true) }))
    return result.ok
  }, [])

  return { pay, busyId, errors }
}
