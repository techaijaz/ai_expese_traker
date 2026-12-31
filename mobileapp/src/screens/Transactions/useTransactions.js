import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState, DeviceEventEmitter } from 'react-native'
import { ENTRY_SAVED } from '../../entryLogic'
import { lockPaused } from '../../lock'
import { api } from '../../session'
import { appendRows, fetchPages as fetchUpTo, listPath, totalsPath } from '../../transactionsLogic'

// The month's entries, 20 at a time from page 1, and the month's totals. An answer for an older month, filter or
// search is dropped. rows: undefined while loading, null when the first page failed.
export default function useTransactions(month, filters) {
  const [list, setList] = useState({ rows: undefined, total: 0, pages: 1, page: 1 })
  const [overview, setOverview] = useState(undefined) // undefined loading, null failed
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreFailed, setMoreFailed] = useState(false)
  const generation = useRef(0)
  const loaded = useRef(1)

  // Fetches pages 1..pages and replaces the list; after a delete this keeps the next page from skipping a row.
  const fetchPages = useCallback(async (pages) => {
    const gen = ++generation.current
    try {
      const { rows, pagination, loaded: upTo } = await fetchUpTo((path) => api.request('GET', path), month, filters, pages)
      if (gen !== generation.current) return
      loaded.current = upTo
      setList({ rows, total: pagination.total ?? rows.length, pages: pagination.pages || 1, page: upTo })
      setMoreFailed(false)
    } catch {
      if (gen !== generation.current) return
      setList((s) => (s.rows === undefined ? { ...s, rows: null } : s))
      setMoreFailed(true)
    }
  }, [month, filters])

  // totals have their own counter so a list answer never cancels them
  const totalsGen = useRef(0)
  const loadTotals = useCallback(async () => {
    const gen = ++totalsGen.current
    try {
      const res = await api.request('GET', totalsPath(month, filters))
      if (gen === totalsGen.current) setOverview(res)
    } catch {
      if (gen === totalsGen.current) setOverview(null)
    }
  }, [month, filters])

  const reload = useCallback(() => {
    fetchPages(loaded.current)
    loadTotals()
  }, [fetchPages, loadTotals])

  // fresh numbers when the person comes back to the app
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && !lockPaused() && reload())
    const saved = DeviceEventEmitter.addListener(ENTRY_SAVED, reload)
    return () => { sub.remove(); saved.remove() }
  }, [reload])

  // a new month, filter or search starts again from the first page; also the "Try again" button
  const start = useCallback(() => {
    loaded.current = 1
    setList({ rows: undefined, total: 0, pages: 1, page: 1 })
    setOverview(undefined)
    setMoreFailed(false)
    fetchPages(1)
    loadTotals()
  }, [fetchPages, loadTotals])

  useEffect(() => {
    // a new month, filter or search must clear the list and ask again; this is the sync step, not derived state
    // eslint-disable-next-line react-hooks/set-state-in-effect
    start()
  }, [start])

  const loadMore = useCallback(async () => {
    if (loadingMore || list.page >= list.pages) return
    const gen = generation.current
    setLoadingMore(true)
    setMoreFailed(false)
    try {
      const res = await api.request('GET', listPath(month, filters, list.page + 1))
      if (gen !== generation.current) return
      loaded.current = list.page + 1
      setList((s) => ({ ...s, rows: appendRows(s.rows || [], res?.transactions || []), total: res?.pagination?.total ?? s.total, pages: res?.pagination?.pages ?? s.pages, page: list.page + 1 }))
    } catch {
      if (gen === generation.current) setMoreFailed(true)
    } finally {
      setLoadingMore(false)
    }
  }, [loadingMore, list, month, filters])

  // a deleted entry leaves the list at once; the reload that follows makes it exact
  const remove = useCallback((id) => {
    setList((s) => (Array.isArray(s.rows) ? { ...s, rows: s.rows.filter((r) => (r.publicId || r.id) !== id), total: Math.max(0, s.total - 1) } : s))
  }, [])

  return { rows: list.rows, total: list.total, hasMore: list.page < list.pages, overview, loadingMore, moreFailed, loadMore, reload, remove, retry: start }
}
