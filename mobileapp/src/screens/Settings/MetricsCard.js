import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { SettingsCard } from '../../kit/settings'
import { categoryCount, lastSignIn } from '../../metrics'
import { regionFrom } from '../../regions'
import { api } from '../../session'
import { createStyles } from '../../theme'

// Four counts, each from its own call so one failure only blanks its own tile (shown as –).
export default function MetricsCard({ user }) {
  const [counts, setCounts] = useState({})

  useEffect(() => {
    let alive = true
    const set = (key, fn) => (data) => alive && setCounts((c) => ({ ...c, [key]: fn(data) }))
    const get = (path) => api.request('GET', path)
    get('/users/storage-stats').then(set('stats', (d) => d), () => {})
    get('/accounts').then(set('accounts', (d) => (Array.isArray(d) ? d.length : d?.accounts?.length)), () => {})
    get('/categories').then(set('categories', (d) => categoryCount(d?.grouped || d)), () => {})
    return () => { alive = false }
  }, [])

  const tiles = [
    ['Transactions', counts.stats?.transactions],
    ['Accounts', counts.accounts],
    ['Categories', counts.categories],
    ['People', counts.stats?.parties]
  ]
  const previous = lastSignIn(user?.lastLoginAt, regionFrom(user).dateFormat)

  return (
    <SettingsCard title="System metrics">
      <View style={st.grid}>
        {tiles.map(([label, value]) => (
          <View key={label} style={st.tile}>
            <Text style={st.value}>{value ?? '–'}</Text>
            <Text style={st.label}>{label}</Text>
          </View>
        ))}
      </View>
      {previous ? <Text style={st.previous}>Previous sign in: {previous}</Text> : null}
    </SettingsCard>
  )
}

const st = createStyles((theme) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 6 },
  tile: { width: '48%', backgroundColor: theme.bg3, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12 },
  value: { fontSize: 24, fontWeight: '800', color: theme.text },
  label: { fontSize: 12, color: theme.text3 },
  previous: { fontSize: 12, color: theme.text3, marginTop: 12 }
}))
