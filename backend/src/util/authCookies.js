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

// Both tokens carry the lock id, so the browser stays on its own lock when the access token is renewed.
export const issueLockedSession = (res, user, lockId) => {
    const claims = { userId: user.id, role: user.role, lockId }
    const accessToken = quiker.genrateToken(claims, config.ACCESS_TOKEN.SECRET, config.ACCESS_TOKEN.EXPIRY)
    const refreshToken = quiker.genrateToken(claims, config.REFRESH_TOKEN.SECRET, config.REFRESH_TOKEN.EXPIRY)
    res.cookie('accessToken', accessToken, cookieOptions(config.ACCESS_TOKEN.EXPIRY)).cookie('refreshToken', refreshToken, cookieOptions(config.REFRESH_TOKEN.EXPIRY))
    return accessToken
}
