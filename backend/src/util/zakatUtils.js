import dayjs from 'dayjs'

export const SILVER_NISAB_GRAMS = 612.36
export const GOLD_NISAB_GRAMS = 87.48
export const ZAKAT_RATE = 0.025

const HIJRI = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' })
const at = (ymd) => new Date(`${ymd}T12:00:00Z`)
const money = (n) => Math.round(n * 100) / 100

/** The Hijri day, month and year of a 'YYYY-MM-DD' date. */
export const hijriOf = (ymd) => {
    const p = Object.fromEntries(HIJRI.formatToParts(at(ymd)).map((x) => [x.type, Number(x.value)]))
    return { day: p.day, month: p.month, year: p.year }
}

/**
 * The zakat date this year: the first day on or after `today` that falls on the Hijri
 * month and day, and the one a year before it. Hijri years are 354 or 355 days.
 */
export const zakatDates = (today, month, day) => {
    const hit = (ymd) => {
        const h = hijriOf(ymd)
        return h.month === month && h.day === day
    }
    let next = today
    for (let i = 0; i < 360 && !hit(next); i += 1) next = dayjs(next).add(1, 'day').format('YYYY-MM-DD')
    let previous = dayjs(next).subtract(1, 'day').format('YYYY-MM-DD')
    for (let i = 0; i < 360 && !hit(previous); i += 1) previous = dayjs(previous).subtract(1, 'day').format('YYYY-MM-DD')
    return { next, previous, hijri: hijriOf(next) }
}

const KEPT = { GOLD: true, SILVER: true }
/** What counts when the person has not chosen: money and investments, gold and silver, money owed to them. */
export const countedByDefault = (kind, type) => (kind === 'asset' ? !!KEPT[type] : true)

/** Zakat on `net` against the nisab. Reaching the nisab exactly makes it due. */
export const zakatOn = (net, nisab) => {
    if (nisab === null) return { due: null, zakat: 0 }
    const due = net >= nisab && net > 0
    return { due, zakat: due ? money(net * ZAKAT_RATE) : 0 }
}

export const nisabOf = (basis, silverPrice, goldPrice) => {
    const price = basis === 'gold' ? goldPrice : silverPrice
    if (!price || price <= 0) return null
    return money(price * (basis === 'gold' ? GOLD_NISAB_GRAMS : SILVER_NISAB_GRAMS))
}
