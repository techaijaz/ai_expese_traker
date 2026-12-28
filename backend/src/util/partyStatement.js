const cents = (v) => Math.round((Number(v) || 0) * 100)
const money = (c) => c / 100

/**
 * One person's statement: where it started, what you gave and got, where it ended.
 *
 * Balances are what the person owes you (below zero: what you owe them). `entries` and `writeOffs`
 * each carry `day` (YYYY-MM-DD), `at` (to order the same day) and `move`, the signed change to
 * the balance. Part of the balance has no entry (a bill-split settlement changes it directly), so
 * the difference to the real balance is `unlisted`, and sits in the opening balance. That keeps the
 * closing balance equal to the real one, and the leftover is shown, never hidden.
 */
export const buildStatement = ({ netDebt, entries, writeOffs = [], from = null, to = null }) => {
    const items = [
        ...entries.map((e) => ({ ...e, kind: 'entry' })),
        ...writeOffs.map((w) => ({ ...w, kind: 'writeOff' }))
    ].sort((a, b) => a.day.localeCompare(b.day) || new Date(a.at) - new Date(b.at))

    const itemised = items.reduce((sum, i) => sum + cents(i.move), 0)
    const unlisted = cents(netDebt) - itemised
    const before = items.filter((i) => from && i.day < from).reduce((sum, i) => sum + cents(i.move), 0)

    const opening = unlisted + before
    let running = opening
    let gave = 0
    let got = 0
    const rows = items
        .filter((i) => (!from || i.day >= from) && (!to || i.day <= to))
        .map((i) => {
            const move = cents(i.move)
            if (move > 0) gave += move
            else got -= move
            running += move
            return { day: i.day, kind: i.kind, note: i.note, gave: move > 0 ? money(move) : 0, got: move < 0 ? money(-move) : 0, balance: money(running) }
        })

    return {
        opening: money(opening),
        gave: money(gave),
        got: money(got),
        closing: money(running),
        unlisted: money(unlisted),
        rows
    }
}

// A cell that starts with = + - @ would run as a formula in Excel, so it gets a leading quote mark
const cell = (v) => {
    const text = String(v ?? '')
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** The statement as CSV for a spreadsheet: the opening balance as the first line, then one line per entry. */
export const statementCsv = (statement) => {
    const lines = [['Date', 'Note', 'You gave', 'You got back', 'Balance'], ['', 'Opening balance', '', '', statement.opening]]
    for (const r of statement.rows) lines.push([r.day, r.kind === 'writeOff' ? `Written off${r.note ? `: ${r.note}` : ''}` : r.note, r.gave || '', r.got || '', r.balance])
    return `\uFEFF${lines.map((l) => l.map(cell).join(',')).join('\r\n')}\r\n`
}
