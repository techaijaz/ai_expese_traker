import dayjs from 'dayjs'

const STEPS = { DAILY: [1, 'day'], WEEKLY: [1, 'week'], MONTHLY: [1, 'month'], QUARTERLY: [3, 'month'], YEARLY: [1, 'year'] }

/** The date a repeating payment falls due after this one. */
export default (date, frequency) => dayjs(date).add(...(STEPS[frequency] || STEPS.MONTHLY)).toDate()
