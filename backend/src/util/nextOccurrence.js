import dayjs from 'dayjs'

const STEPS = { DAILY: [1, 'day'], WEEKLY: [1, 'week'], MONTHLY: [1, 'month'], QUARTERLY: [3, 'month'], YEARLY: [1, 'year'] }

/**
 * The first date of a repeating payment after `after`, counted from the day it started so
 * a payment on the 31st comes back to the 31st after a short month. `after` itself never counts.
 */
export default (start, frequency, after = start) => {
    const [size, unit] = STEPS[frequency] || STEPS.MONTHLY
    const from = dayjs(start).startOf('day')
    const limit = dayjs(after)
    let n = 1
    while (!from.add(n * size, unit).isAfter(limit, 'day')) n++
    return from.add(n * size, unit).toDate()
}

/**
 * The oldest of the newest `max` dates a rule has reached by `today`, counted from the day it started
 * (the start date is the first one). A rule that stopped for months books from here, not from the start.
 */
export const oldestKept = (start, frequency, today, max) => {
    const [size, unit] = STEPS[frequency] || STEPS.MONTHLY
    const from = dayjs(start).startOf('day')
    const limit = dayjs(today)
    let n = Math.max(0, Math.floor(limit.diff(from, unit) / size))
    while (from.add((n + 1) * size, unit).isAfter(limit, 'day') === false) n++
    while (n > 0 && from.add(n * size, unit).isAfter(limit, 'day')) n--
    return from.add(Math.max(0, n - (max - 1)) * size, unit).toDate()
}

/** Roughly how many dates of a rule lie between two days (for a log line, not for booking). */
export const countBetween = (from, to, frequency) => {
    const [size, unit] = STEPS[frequency] || STEPS.MONTHLY
    return Math.max(0, Math.round(dayjs(to).diff(dayjs(from), unit, true) / size))
}
