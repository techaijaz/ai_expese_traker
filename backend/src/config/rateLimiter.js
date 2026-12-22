import { RateLimiterMemory } from 'rate-limiter-flexible'

// Per client address. Created on import: the routers take them while they load.
export const rateLimiter = new RateLimiterMemory({ points: 300, duration: 60 })
// Sign in, sign up and password reset together
export const authRateLimiter = new RateLimiterMemory({ points: 10, duration: 15 * 60 })
export const exportRateLimiter = new RateLimiterMemory({ points: 10, duration: 60 * 60 })
// AI requests, counted per signed-in person (several people can share one phone-network address)
export const aiRateLimiter = new RateLimiterMemory({ points: 20, duration: 60 })
export const aiTestRateLimiter = new RateLimiterMemory({ points: 5, duration: 60 })
// unlock and app-lock set-up: two calls per try, so room for a few tries a minute
export const lockRateLimiter = new RateLimiterMemory({ points: 20, duration: 60 })
export const byUser = (req) => req.authenticatedUser?.id ?? req.ip
