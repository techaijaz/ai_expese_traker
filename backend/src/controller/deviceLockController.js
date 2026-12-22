import config from '../config/config.js'
import quiker from '../util/quiker.js'
import httpResponse from '../util/httpResponse.js'
import httpError from '../util/httpError.js'
import responseMessage from '../constant/responseMessage.js'
import { cookieOptions } from '../util/authCookies.js'
import deviceLockModel from '../model/deviceLockModel.js'
import deviceLockService from '../service/deviceLockService.js'
import { startSession } from './userController.js'

const CHALLENGE_COOKIE = 'lockChallenge'
const CHALLENGE_SECONDS = 300
// its own key: the same key as the access token would make this cookie work as a login
const CHALLENGE_KEY = `${config.ACCESS_TOKEN.SECRET}:device-lock-challenge`
// "right away", 1 minute, 5 minutes
const IDLE_CHOICES = [0, 60, 300]

const rememberChallenge = (res, kind, userId, challenge) => {
    const token = quiker.genrateToken({ kind, userId, challenge }, CHALLENGE_KEY, CHALLENGE_SECONDS)
    res.cookie(CHALLENGE_COOKIE, token, cookieOptions(CHALLENGE_SECONDS))
}

// The challenge goes out once and is used once.
const takeChallenge = (req, res, kind, userId) => {
    res.clearCookie(CHALLENGE_COOKIE, cookieOptions())
    try {
        const data = quiker.verifyToken(req.cookies?.[CHALLENGE_COOKIE], CHALLENGE_KEY)
        return data.kind === kind && Number(data.userId) === Number(userId) ? data.challenge : null
    } catch {
        return null
    }
}

// Both tokens carry the lock id, so the browser stays on its own lock when the access token is renewed.
const issueLockedSession = (res, user, lockId) => {
    const claims = { userId: user.id, role: user.role, lockId }
    const accessToken = quiker.genrateToken(claims, config.ACCESS_TOKEN.SECRET, config.ACCESS_TOKEN.EXPIRY)
    const refreshToken = quiker.genrateToken(claims, config.REFRESH_TOKEN.SECRET, config.REFRESH_TOKEN.EXPIRY)
    res.cookie('accessToken', accessToken, cookieOptions(config.ACCESS_TOKEN.EXPIRY)).cookie('refreshToken', refreshToken, cookieOptions(config.REFRESH_TOKEN.EXPIRY))
    return accessToken
}

const idleFrom = (body) => {
    const idleSeconds = Number(body?.idleSeconds)
    return IDLE_CHOICES.includes(idleSeconds) ? idleSeconds : null
}

const bad = (next, req, message, status = 422) => httpError(next, new Error(message), req, status)

export default {
    // Works while locked: the page asks this first to know whether to show the lock screen.
    status: async (req, res, next) => {
        try {
            const lock = req.deviceLock
            httpResponse(req, res, 200, responseMessage.SUCCESS, lock ? { enabled: true, locked: !lock.unlocked, idleSeconds: lock.idleSeconds } : { enabled: false, locked: false, idleSeconds: 0 })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    registerOptions: async (req, res, next) => {
        try {
            if (req.deviceLock) return bad(next, req, 'The app lock is already on for this browser.', 409)
            const options = await deviceLockService.registrationOptions(req.authenticatedUser)
            rememberChallenge(res, 'register', req.authenticatedUser.id, options.challenge)
            httpResponse(req, res, 200, responseMessage.SUCCESS, options)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    registerVerify: async (req, res, next) => {
        try {
            const user = req.authenticatedUser
            const idleSeconds = idleFrom(req.body)
            if (req.deviceLock) return bad(next, req, 'The app lock is already on for this browser.', 409)
            if (idleSeconds === null || !req.body?.response) return bad(next, req, 'Choose when to lock and try again.')
            const challenge = takeChallenge(req, res, 'register', user.id)
            if (!challenge) return bad(next, req, 'That took too long. Please try again.', 400)

            let saved = null
            try {
                saved = await deviceLockService.verifyRegistration({ response: req.body.response, challenge })
            } catch {
                saved = null
            }
            if (!saved) return bad(next, req, 'Your phone could not confirm it was you. Please try again.', 400)

            const lockId = await deviceLockModel.create({ userId: user.id, idleSeconds, ...saved })
            const accessToken = issueLockedSession(res, user, lockId)
            httpResponse(req, res, 200, responseMessage.SUCCESS, { accessToken, idleSeconds })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    unlockOptions: async (req, res, next) => {
        try {
            if (!req.deviceLock) return bad(next, req, 'The app lock is not on for this browser.', 409)
            const options = await deviceLockService.authenticationOptions(req.deviceLock)
            rememberChallenge(res, 'unlock', req.authenticatedUser.id, options.challenge)
            httpResponse(req, res, 200, responseMessage.SUCCESS, options)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    unlockVerify: async (req, res, next) => {
        try {
            const lock = req.deviceLock
            if (!lock) return bad(next, req, 'The app lock is not on for this browser.', 409)
            if (!req.body?.response) return bad(next, req, 'Unlock with your fingerprint, face or PIN.')
            const challenge = takeChallenge(req, res, 'unlock', req.authenticatedUser.id)
            if (!challenge) return bad(next, req, 'That took too long. Please try again.', 400)

            let newCounter = null
            try {
                // the stored row is read again here so the counter is current
                newCounter = await deviceLockService.verifyAuthentication({ response: req.body.response, challenge, lock })
            } catch {
                newCounter = null
            }
            if (newCounter === null) return bad(next, req, 'Your phone could not confirm it was you. Please try again.', 401)

            await deviceLockModel.unlock(lock.id, newCounter)
            httpResponse(req, res, 200, responseMessage.SUCCESS, { unlocked: true })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    lock: async (req, res, next) => {
        try {
            if (req.deviceLock) await deviceLockModel.lock(req.deviceLock.id)
            httpResponse(req, res, 200, responseMessage.SUCCESS, { locked: true })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    setIdle: async (req, res, next) => {
        try {
            const idleSeconds = idleFrom(req.body)
            if (!req.deviceLock) return bad(next, req, 'The app lock is not on for this browser.', 409)
            if (idleSeconds === null) return bad(next, req, 'Choose right away, 1 minute or 5 minutes.')
            await deviceLockModel.setIdle(req.deviceLock.id, idleSeconds)
            httpResponse(req, res, 200, responseMessage.SUCCESS, { idleSeconds })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    // Only reachable while unlocked, so turning the lock off needs the fingerprint or PIN first.
    turnOff: async (req, res, next) => {
        try {
            if (!req.deviceLock) return bad(next, req, 'The app lock is not on for this browser.', 409)
            await deviceLockModel.remove(req.deviceLock.id)
            const { accessToken } = await startSession(res, req.authenticatedUser, {})
            httpResponse(req, res, 200, responseMessage.SUCCESS, { accessToken })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
