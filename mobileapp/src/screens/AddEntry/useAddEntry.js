import { useCallback, useEffect, useRef, useState } from 'react'
import { DeviceEventEmitter } from 'react-native'
import { buildPayload, withPublicIds, ENTRY_SAVED, newForm, saveFailure, settle, typeOf, validate, withKind, withTab } from '../../entryLogic'
import { api } from '../../session'

// api.js has no timeout; a hung save must not trap the person in the sheet. The answer then is "could not confirm".
const SAVE_WAIT_MS = 30000
const withTimeout = (promise) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('Timed out'), { status: 0 })), SAVE_WAIT_MS))])

const EMPTY = { status: 'loading', accounts: [], categories: {}, people: [] }

// The form, the three lists it chooses from, and Save. A failed list is "failed" (with a retry), never "empty".
export default function useAddEntry(onSaved) {
  const [form, setForm] = useState(newForm)
  const [lists, setLists] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const accounts = useRef([])
  const saving = useRef(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([api.request('GET', '/accounts'), api.request('GET', '/categories'), api.request('GET', '/parties')])
      .then(([acc, cat, par]) => {
        if (cancelled) return
        accounts.current = withPublicIds(acc)
        setLists({ status: 'ready', accounts: accounts.current, categories: cat?.grouped || {}, people: Array.isArray(par) ? par : [] })
        setForm((f) => settle(f, accounts.current)) // the default account, unless the person already picked one
      })
      .catch(() => !cancelled && setLists({ ...EMPTY, status: 'failed' }))
    return () => { cancelled = true }
  }, [attempt])

  const retry = useCallback(() => {
    setLists(EMPTY)
    setAttempt((n) => n + 1)
  }, [])

  const change = useCallback((patch) => setForm((f) => settle({ ...f, ...patch }, accounts.current)), [])
  const pickTab = useCallback((tab) => setForm((f) => settle(withTab(f, tab), accounts.current)), [])
  const pickKind = useCallback((kind) => setForm((f) => settle(withKind(f, kind), accounts.current)), [])

  const save = useCallback(async (names) => {
    if (saving.current) return
    const problem = validate(form, accounts.current)
    if (problem) { setError(problem); return }
    saving.current = true
    setBusy(true)
    setError('')
    let outcome = null
    try {
      await withTimeout(api.request('POST', '/transactions', buildPayload(form, { names })))
    } catch (err) {
      outcome = saveFailure(err)
    } finally {
      saving.current = false
      setBusy(false)
    }
    // the refresh sits outside the POST's try: a failed refresh must never look like a failed save
    if (!outcome || outcome.saved === 'unknown') DeviceEventEmitter.emit(ENTRY_SAVED)
    if (!outcome) onSaved()
    else setError(outcome.message)
  }, [form, onSaved])

  return { form, lists, busy, error, type: typeOf(form), change, pickTab, pickKind, save, retry }
}
