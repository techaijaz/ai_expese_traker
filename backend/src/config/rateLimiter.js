import { RateLimiterMemory } from 'rate-limiter-flexible'

export let rateLimiter = null
export let authRateLimiter = null

const DURATION = 60
const POINTS = 10

const AUTH_DURATION = 60 * 15 // 15 minutes
const AUTH_POINTS = 5 // 5 attempts per 15 mins

export const initRateLimiter = () => {
    rateLimiter = new RateLimiterMemory({
        points: POINTS,
        duration: DURATION
    })

    authRateLimiter = new RateLimiterMemory({
        points: AUTH_POINTS,
        duration: AUTH_DURATION
    })
}
