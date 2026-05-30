import { RateLimiterMemory } from 'rate-limiter-flexible'

export let rateLimiter = null
export let authRateLimiter = null
export let exportRateLimiter = null

const DURATION = 60
const POINTS = 10

const AUTH_DURATION = 60 * 15 // 15 minutes
const AUTH_POINTS = 5 // 5 attempts per 15 mins

// Limit exports to 3 per hour
const EXPORT_DURATION = 60 * 60 // 1 hour
const EXPORT_POINTS = 3 // 3 attempts per hour

export const initRateLimiter = () => {
    rateLimiter = new RateLimiterMemory({
        points: POINTS,
        duration: DURATION
    })

    authRateLimiter = new RateLimiterMemory({
        points: AUTH_POINTS,
        duration: AUTH_DURATION
    })

    exportRateLimiter = new RateLimiterMemory({
        points: EXPORT_POINTS,
        duration: EXPORT_DURATION
    })
}
