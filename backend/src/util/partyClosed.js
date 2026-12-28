const MAX_NAME = 72
const SUFFIX = / \((NPA|Closed)( \d+)?\)$/

const money = (v) => Math.round((Number(v) || 0) * 100) / 100
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Where each person's balance goes in net worth. A closed person (isNpa) is left out either way:
 * what they owe you is `npa`, what you owe them is `waived`. Everyone else is a receivable
 * (they owe you) or an informal debt (you owe them).
 */
export const partyBuckets = (parties) => {
    const sums = { receivables: 0, informalDebt: 0, npa: 0, waived: 0 }
    parties.forEach((p) => {
        const nd = money(p.netDebt)
        const closed = Boolean(Number(p.isNpa))
        if (nd > 0) sums[closed ? 'npa' : 'receivables'] += nd
        else if (nd < 0) sums[closed ? 'waived' : 'informalDebt'] += -nd
    })
    return sums
}

/** "Iktidar" closed while they owe you becomes "Iktidar (NPA)"; when you owe them, "(Closed)". A taken name gets a number: "(NPA 2)". */
export const closedName = (name, owedToYou, takenNames) => {
    const label = owedToYou ? 'NPA' : 'Closed'
    const fits = (suffix) => `${name.trim().slice(0, MAX_NAME - suffix.length).trim()}${suffix}`
    let candidate = fits(` (${label})`)
    for (let n = 2; takenNames.some((t) => same(t, candidate)); n += 1) candidate = fits(` (${label} ${n})`)
    return candidate
}

/** The name before it was closed, only when that name is free and still ends the way closing left it. */
export const reopenedName = (name, takenNames) => {
    if (!SUFFIX.test(name)) return name
    const base = name.replace(SUFFIX, '').trim()
    return base && !takenNames.some((t) => same(t, base)) ? base : name
}
