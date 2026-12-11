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
