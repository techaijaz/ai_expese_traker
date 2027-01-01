import { useCallback, useEffect, useRef, useState } from 'react'
import { DeviceEventEmitter } from 'react-native'
import { buildPayload, withTimeout, withPublicIds, ENTRY_SAVED, newForm, saveFailure, settle, typeOf, validate, withKind, withTab } from '../../entryLogic'
import { editRequest, formFromEntry, ownAccounts, validateEdit } from '../../editLogic'
import { api } from '../../session'
import { runAction } from '../Accounts/runAction'

const EMPTY = { status: 'loading', accounts: [], categories: {}, people: [] }

// The form, the three lists it chooses from, and Save. A failed list is "failed" (with a retry), never "empty".
// With `txn` it edits that saved entry: the form starts from it and Save sends only what changed (PATCH).
export default function useAddEntry(onSaved, txn = null, initialTab = null) {
  const [form, setForm] = useState(() => (txn ? formFromEntry(txn) : initialTab ? withTab(newForm(), initialTab) : newForm()))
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
        accounts.current = txn ? ownAccounts(withPublicIds(acc), txn) : withPublicIds(acc)
        setLists({ status: 'ready', accounts: accounts.current, categories: cat?.grouped || {}, people: Array.isArray(par) ? par : [] })
        setForm((f) => settle(f, accounts.current)) // the default account, unless the person already picked one
      })
      .catch(() => !cancelled && setLists({ ...EMPTY, status: 'failed' }))
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- txn is fixed for the life of the form (Open is keyed by it)
  }, [attempt])

  const retry = useCallback(() => {
    setLists(EMPTY)
    setAttempt((n) => n + 1)
  }, [])

  const change = useCallback((patch) => setForm((f) => settle({ ...f, ...patch }, accounts.current)), [])
  const pickTab = useCallback((tab) => setForm((f) => settle(withTab(f, tab), accounts.current)), [])
  const pickKind = useCallback((kind) => setForm((f) => settle(withKind(f, kind), accounts.current)), [])

  // An edit sets values (it does not add), so asking again after "no answer" is safe: the second time nothing is left to change.
  // runAction refreshes the lists after a success and after an unknown result, never after a plain refusal.
  const saveEdit = useCallback(async (names) => {
    const request = editRequest(form, txn, { names })
    if (!request) { setError('Nothing has changed.'); return }
    saving.current = true
    setBusy(true)
    setError('')
    const result = await runAction(request, true, 'Transactions')
    saving.current = false
    setBusy(false)
    if (result.ok) onSaved()
    else setError(result.message)
  }, [form, onSaved, txn])

  const save = useCallback(async (names) => {
    if (saving.current) return
    const problem = txn ? validateEdit(form, txn, accounts.current) : validate(form, accounts.current)
    if (problem) { setError(problem); return }
    if (txn) return saveEdit(names)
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
  }, [form, onSaved, txn, saveEdit])

  return { txn, form, lists, busy, error, type: typeOf(form), change, pickTab, pickKind, save, retry }
}
