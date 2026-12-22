import { Router } from 'express'
import deviceLockController from '../controller/deviceLockController.js'
import authentication, { authenticationAllowLocked } from '../middleware/authentication.js'
import rateLimit from '../middleware/rateLimit.js'
import { lockRateLimiter, byUser } from '../config/rateLimiter.js'

const router = Router()
const tries = rateLimit(lockRateLimiter, 'Too many tries. Please wait a minute and try again.', byUser)

// These work while the app is locked.
router.route('/').get(authenticationAllowLocked, deviceLockController.status)
router.route('/unlock/options').post(authenticationAllowLocked, tries, deviceLockController.unlockOptions)
router.route('/unlock/verify').post(authenticationAllowLocked, tries, deviceLockController.unlockVerify)
router.route('/lock').post(authenticationAllowLocked, deviceLockController.lock)

// These need the app to be unlocked.
router.route('/register/options').post(authentication, tries, deviceLockController.registerOptions)
router.route('/register/verify').post(authentication, tries, deviceLockController.registerVerify)
router.route('/').put(authentication, deviceLockController.setIdle).delete(authentication, deviceLockController.turnOff)

export default router
