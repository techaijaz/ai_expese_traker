import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native'
import { formatAmount } from '../../format'
import { Icon, Pill, Row } from '../../kit'
import { api } from '../../session'
import { createStyles, theme } from '../../theme'
import { appliedFilters, groupByDay, monthStart, monthTitle, readEntry, stepMonth, totalsOf } from '../../transactionsLogic'
import AddEntry from '../AddEntry'
import DetailSheet from './DetailSheet'
import FilterSheet from './FilterSheet'
import useTransactions from './useTransactions'

const NO_FILTERS = { type: 'all', account: 'all', category: 'all', party: 'all', search: '' }
const idOf = (item) => item.publicId || item.id
const TYPE_NAMES = { expense: 'Expense', income: 'Income', transfer: 'Transfer', debt: 'Debt', repayment: 'Repayment' }

// The lists the Filter offers. A list that fails to load is just empty; the filter still works for the rest.
function useFilterLists() {
  const [lists, setLists] = useState({ accounts: [], categories: [], parties: [] })
  useEffect(() => {
    let cancelled = false
    const ask = async (path, pick) => {
      try {
        const res = await api.request('GET', path)
        return pick(res)
      } catch {
        return []
      }
    }
    Promise.all([
      ask('/accounts', (res) => (Array.isArray(res) ? res.filter((a) => !a.isDeleted) : [])),
      ask('/categories', (res) => {
        const grouped = res?.grouped || res || {}
        return Array.isArray(grouped) ? grouped : Object.values(grouped).flat()
      }),
      ask('/parties', (res) => (Array.isArray(res) ? res : []))
    ]).then(([accounts, categories, parties]) => {
      if (!cancelled) setLists({ accounts, categories, parties })
    })
    return () => { cancelled = true }
  }, [])
  return lists
}

function Tile({ label, value, tone }) {
  return (
    <View style={st.tile}>
      <Text style={st.tileLabel}>{label}</Text>
      <Text style={[st.tileValue, tone === 'in' && { color: theme.green }]} numberOfLines={1} adjustsFontSizeToFit>{value === null ? '—' : formatAmount(value, 0)}</Text>
    </View>
  )
}

// `focus` is set when another page sends the person here (a budget's "See all"): that category's expenses of that month
export default function Transactions({ focus }) {
  const [month, setMonth] = useState(() => (focus?.month ? monthStart(new Date(focus.month)) : monthStart()))
  const [filters, setFilters] = useState(() => (focus?.category ? { ...NO_FILTERS, category: focus.category, type: 'expense' } : NO_FILTERS))
  const [searchText, setSearchText] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null)
  const lists = useFilterLists()
  const data = useTransactions(month, filters)
  const totals = totalsOf(data.overview)

  // the search is sent half a second after the typing stops
  useEffect(() => {
    const timer = setTimeout(() => setFilters((f) => (f.search === searchText.trim() ? f : { ...f, search: searchText.trim() })), 500)
    return () => clearTimeout(timer)
  }, [searchText])

  const days = useMemo(() => (Array.isArray(data.rows) ? groupByDay(data.rows, data.hasMore) : []), [data.rows, data.hasMore])
  const applied = appliedFilters(filters)
  const nameOf = (key, items) => items.find((i) => idOf(i) === filters[key])?.name
  const chips = applied.map((key) => ({
    key,
    name: key === 'type' ? TYPE_NAMES[filters.type] || filters.type : nameOf(key, lists[{ account: 'accounts', category: 'categories', party: 'parties' }[key]]) || key
  }))
  const clear = () => { setFilters(NO_FILTERS); setSearchText('') }
  const options = (items) => items.map((i) => ({ value: idOf(i), label: i.name }))

  return (
    <View style={st.page}>
      <View style={st.month}>
        <Text style={st.monthTitle}>{monthTitle(month)}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setMonth(stepMonth(month, -1))} style={({ pressed }) => [st.arrow, pressed && st.pressed]}><Icon name="ChevronLeft" size={18} color={theme.text} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => setMonth(stepMonth(month, 1))} style={({ pressed }) => [st.arrow, pressed && st.pressed]}><Icon name="ChevronRight" size={18} color={theme.text} /></Pressable>
      </View>

      <View style={st.tiles}>
        <Tile label="Money in" value={totals.income} tone="in" />
        <Tile label="Money out" value={totals.expense} />
        <Tile label="Saved" value={totals.saved} />
      </View>

      <View style={st.search}>
        <View style={st.input}>
          <Icon name="Search" size={18} color={theme.text3} />
          <TextInput style={st.inputText} value={searchText} onChangeText={setSearchText} placeholder="Search title or amount" placeholderTextColor={theme.text3} returnKeyType="search" autoCorrect={false} accessibilityLabel="Search" />
        </View>
        <Pressable accessibilityRole="button" onPress={() => setFilterOpen(true)} style={({ pressed }) => [st.filter, pressed && st.pressed]}>
          <Text style={st.filterText}>{applied.length ? `Filter (${applied.length})` : 'Filter'}</Text>
        </Pressable>
      </View>

      {chips.length > 0 && (
        <View style={st.chips}>
          {chips.map((c) => (
            <Pressable key={c.key} accessibilityRole="button" accessibilityLabel={`Remove ${c.name}`} onPress={() => setFilters({ ...filters, [c.key]: 'all' })} style={({ pressed }) => [st.chip, pressed && st.pressed]}>
              <Text style={st.chipText}>{c.name}</Text>
              <Icon name="X" size={14} color={theme.text} />
            </Pressable>
          ))}
        </View>
      )}

      {data.rows === undefined && <View accessibilityLabel="Loading" style={st.loading} />}
      {data.rows === null && (
        <View style={st.message}>
          <Text style={st.messageTitle}>Could not load transactions</Text>
          <Text style={st.messageText}>Check your connection and try again.</Text>
          <Pressable accessibilityRole="button" onPress={data.retry} style={({ pressed }) => [st.button, pressed && st.pressed]}><Text style={st.buttonText}>Try again</Text></Pressable>
        </View>
      )}
      {Array.isArray(data.rows) && data.rows.length === 0 && (
        <View style={st.message}>
          <Text style={st.messageTitle}>Nothing matches</Text>
          <Text style={st.messageText}>Try another month or remove a filter.</Text>
          <Pressable accessibilityRole="button" onPress={clear} style={({ pressed }) => [st.button, pressed && st.pressed]}><Text style={st.buttonText}>Clear filters</Text></Pressable>
        </View>
      )}

      {days.map((day) => (
        <View key={day.key}>
          <View style={st.day}>
            <Text style={st.dayName}>{day.label}</Text>
            <Text style={st.dayTotal}>
              {day.earned > 0 && <Text style={{ color: theme.green }}>{`+${formatAmount(day.earned, 0)} `}</Text>}
              {day.spent > 0 && `Spent ${formatAmount(day.spent, 0)}`}
            </Text>
          </View>
          {day.rows.map((txn, i) => {
            const e = readEntry(txn)
            return (
              <Row
                key={txn.publicId || txn.id}
                first={i === 0}
                mark={e.icon}
                tone={e.tone === 'in' ? 'in' : 'soon'}
                title={e.title}
                onPress={() => setSelected(txn)}
                right={<Text style={[st.amount, e.tone === 'in' && { color: theme.green }, e.tone === 'transfer' && { color: theme.text2 }]}>{`${e.sign}${formatAmount(txn.amount)}`}</Text>}
              >
                <View style={st.aboutRow}>
                  <Text style={st.about} numberOfLines={1}>{e.about}</Text>
                  {e.pending && <Pill tone="warn">Pending</Pill>}
                </View>
              </Row>
            )
          })}
        </View>
      ))}

      {data.hasMore && (
        <Pressable accessibilityRole="button" disabled={data.loadingMore} onPress={data.loadMore} style={({ pressed }) => [st.button, st.more, pressed && st.pressed]}>
          {data.loadingMore ? <ActivityIndicator color={theme.text} /> : <Text style={st.buttonText}>{data.moreFailed ? 'Could not load more. Try again' : 'Load older'}</Text>}
        </Pressable>
      )}

      <FilterSheet visible={filterOpen} onClose={() => setFilterOpen(false)} filters={filters} onChange={setFilters} onClear={clear} total={data.rows === undefined || data.rows === null ? null : data.total}
        lists={{ accounts: options(lists.accounts), categories: options(lists.categories), parties: options(lists.parties) }} />
      <DetailSheet txn={selected} onClose={() => setSelected(null)} onEdit={(txn) => { setSelected(null); setEditing(txn) }} onDeleted={() => { data.remove(selected.publicId || selected.id); setSelected(null); data.reload() }} />
      {/* the list reloads itself when the save is announced (ENTRY_SAVED), so a saved edit shows up here */}
      <AddEntry visible={Boolean(editing)} entry={editing} onClose={() => setEditing(null)} onSaved={() => setEditing(null)} />
    </View>
  )
}

const st = createStyles((theme) => ({
  page: { gap: 12 },
  month: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  monthTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: theme.text },
  arrow: { width: 40, height: 40, borderRadius: 999, borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, backgroundColor: theme.bg3, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 9 },
  tileLabel: { fontSize: 12, color: theme.text3 },
  tileValue: { fontSize: 16, fontWeight: '700', color: theme.text },
  search: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: theme.border, borderRadius: 999, backgroundColor: theme.bg2 },
  inputText: { flex: 1, fontSize: 15, color: theme.text, paddingVertical: 0 },
  filter: { minHeight: 44, paddingHorizontal: 18, borderWidth: 1, borderColor: theme.border, borderRadius: 999, backgroundColor: theme.bg2, alignItems: 'center', justifyContent: 'center' },
  filterText: { fontSize: 14, fontWeight: '700', color: theme.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderWidth: 1, borderColor: theme.border, borderRadius: 999, backgroundColor: theme.bg3 },
  chipText: { fontSize: 13, fontWeight: '700', color: theme.text },
  day: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, paddingTop: 10, paddingBottom: 2, paddingHorizontal: 2 },
  dayName: { fontSize: 13, fontWeight: '700', color: theme.text2 },
  dayTotal: { fontSize: 13, fontWeight: '600', color: theme.text3 },
  amount: { fontSize: 16, fontWeight: '700', color: theme.text },
  aboutRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  about: { flexShrink: 1, fontSize: 13, color: theme.text3 },
  loading: { height: 260, borderRadius: 16, backgroundColor: theme.bg3 },
  message: { paddingVertical: 36 },
  messageTitle: { fontSize: 18, fontWeight: '700', color: theme.text },
  messageText: { fontSize: 14, color: theme.text3, marginTop: 2 },
  button: { alignSelf: 'flex-start', minHeight: 40, paddingHorizontal: 18, marginTop: 12, borderWidth: 1, borderColor: theme.border, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 14, fontWeight: '700', color: theme.text },
  more: { alignSelf: 'center', marginTop: 4 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] }
}))
