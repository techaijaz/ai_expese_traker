import config from '../config/config.js'
import quiker from './quiker.js'
import { EApplicationEnvionment } from '../constant/application.js'

// Same cookie settings the sign-in uses.
export const cookieOptions = (maxAgeSeconds) => {
    const options = {
        path: '/api/v1',
        sameSite: 'lax',
        maxAge: maxAgeSeconds === undefined ? undefined : 1000 * maxAgeSeconds,
        httpOnly: true,
        secure: config.ENV === EApplicationEnvionment.PRODUCTION
    }
    const domain = quiker.getDomainFromUrl(config.SERVER_URL)
    if (domain !== 'localhost') options.domain = domain
    return options
}
