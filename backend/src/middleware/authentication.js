import quiker from '../util/quiker.js'
import config from '../config/config.js'
import databaseService from '../service/databaseService.js'
import deviceLockModel from '../model/deviceLockModel.js'
import httpError from '../util/httpError.js'
import responseMessage from '../constant/responseMessage.js'

export const LOCKED_MESSAGE = 'The app is locked. Unlock it to continue.'

// A browser with the app lock on carries a lockId inside its signed token. The lock row on the server then has to say
// "unlocked", so hiding the lock screen in the browser gets a person nothing. allowLocked is for the few routes
// that must work while locked (unlock, lock, log out).
const authenticate = (allowLocked) => async (req, res, next) => {
    try {
        const { cookies, headers } = req
        let accessToken = null

        // Prioritize Authorization header for better integration with frontend state
        if (headers.authorization && headers.authorization.startsWith('Bearer ')) {
            accessToken = headers.authorization.split(' ')[1]
        } else if (cookies.accessToken) {
            accessToken = cookies.accessToken
        }

        if (accessToken) {
            try {
                const { userId, lockId } = quiker.verifyToken(accessToken, config.ACCESS_TOKEN.SECRET)
                const user = await databaseService.findUserById(userId)
                if (user) {
                    if (lockId) {
                        const lock = await deviceLockModel.findById(lockId)
                        // a removed lock (signed out, password changed) ends this session
                        if (!lock || Number(lock.userId) !== Number(user.id)) {
                            return httpError(next, new Error(responseMessage.UNAUTHORIZED), req, 401)
                        }
                        req.deviceLock = lock
                        if (!lock.unlocked && !allowLocked) {
                            return httpError(next, new Error(LOCKED_MESSAGE), req, 423)
                        }
                        // using the app keeps it unlocked; write only when the window is half gone
                        if (lock.unlocked && lock.secondsLeft < lock.windowSeconds / 2) {
                            await deviceLockModel.touch(lock.id)
                        }
                    }
                    req.authenticatedUser = user
                    return next()
                }
            } catch {
                // Token verification failed
            }
        }
        httpError(next, new Error(responseMessage.UNAUTHORIZED), req, 401)
    } catch (error) {
        httpError(next, error, req, 500)
    }
}

export const authenticationAllowLocked = authenticate(true)
export default authenticate(false)
