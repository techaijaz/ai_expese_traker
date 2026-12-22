import { EApplicationEnvionment } from '../constant/application.js'
import config from '../config/config.js'
import { rateLimiter as defaultLimiter } from '../config/rateLimiter.js'
import httpError from '../util/httpError.js'
import responseMessage from '../constant/responseMessage.js'

// Counts per client address unless told what to count by, e.g. (req) => req.authenticatedUser.id
export default (limiter = defaultLimiter, customMessage = null, keyOf = (req) => req.ip) => {
    return (req, res, next) => {
        if (config.ENV === EApplicationEnvionment.DEVELOPMENT) {
            return next()
        }

        if (limiter) {
            limiter
                .consume(String(keyOf(req)), 1)
                .then(() => {
                    next()
                })
                .catch(() => {
                    const message = customMessage || responseMessage.TOO_MANY_REQUEST
                    httpError(next, new Error(message), req, 429)
                })
        } else {
            next()
        }
    }
}
