import { formatDate } from './format.js'

// GET /categories gives { grouped: { expense: [...], income: [...] } }; count every category in it.
export function categoryCount(grouped) {
  if (Array.isArray(grouped)) return grouped.length
  if (grouped && typeof grouped === 'object') return Object.values(grouped).reduce((n, list) => n + (Array.isArray(list) ? list.length : 0), 0)
  return 0
}

export function lastSignIn(value, dateFormat) {
  const d = new Date(value)
  if (!value || Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${formatDate(value, dateFormat)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
