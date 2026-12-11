import dayjs from 'dayjs'

/**
 * Dates arrive as the person's own wall clock ("1 December, 00:00"). The app says how far
 * that clock is from UTC; without it (older apps) dates are read as the server's own.
 */
export const clientOffset = (req) => {
    const minutes = Number(req.get('x-tz-offset') ?? NaN)
    return Number.isInteger(minutes) && Math.abs(minutes) <= 840 ? minutes : null
}

/** The instant at which the person's clock shows this wall time. */
export const fromClientTime = (wallClock, offset) => {
    if (offset === null || !wallClock) return wallClock
    return new Date(Date.parse(`${dayjs(wallClock).format('YYYY-MM-DDTHH:mm:ss')}Z`) - offset * 60000)
}

/** Minutes from the server's clock to the person's. */
export const clientShift = (offset) => (offset === null ? 0 : offset + new Date().getTimezoneOffset())

/** What the person's clock shows right now. */
export const clientNow = (offset) => dayjs().add(clientShift(offset), 'minute')
