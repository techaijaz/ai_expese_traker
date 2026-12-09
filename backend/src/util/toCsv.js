// Flat rows -> CSV. Strings quoted, numbers/booleans raw, null -> empty, objects as JSON.
const cell = (v) => {
    if (v == null) return ''
    if (typeof v === 'number' || typeof v === 'boolean') return String(v)
    return `"${(typeof v === 'string' ? v : JSON.stringify(v)).replace(/"/g, '""')}"`
}

export default (rows, fields = [...new Set(rows.flatMap(Object.keys))]) =>
    [fields.map(cell), ...rows.map((r) => fields.map((f) => cell(r[f])))].map((l) => l.join(',')).join('\n')
