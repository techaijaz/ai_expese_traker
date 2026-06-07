import { EApplicationEnvionment } from '../constant/application.js'
import config from '../config/config.js'
import { rateLimiter as defaultLimiter } from '../config/rateLimiter.js'
import httpError from '../util/httpError.js'
import responseMessage from '../constant/responseMessage.js'

export default (limiter = defaultLimiter, customMessage = null) => {
    return (req, res, next) => {
        if (config.ENV === EApplicationEnvionment.DEVELOPMENT) {
            return next()
        }

        if (limiter) {
            limiter
                .consume(req.ip, 1)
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
