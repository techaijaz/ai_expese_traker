import { RateLimiterMemory } from 'rate-limiter-flexible'

// Per client address. Created on import: the routers take them while they load.
export const rateLimiter = new RateLimiterMemory({ points: 300, duration: 60 })
// Sign in, sign up and password reset together
export const authRateLimiter = new RateLimiterMemory({ points: 10, duration: 15 * 60 })
export const exportRateLimiter = new RateLimiterMemory({ points: 10, duration: 60 * 60 })
