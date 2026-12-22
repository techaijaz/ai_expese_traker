import { Router } from 'express'
import userController from '../controller/userController.js'
import authentication, { authenticationAllowLocked } from '../middleware/authentication.js'
import rateLimit from '../middleware/rateLimit.js'
import { authRateLimiter, exportRateLimiter } from '../config/rateLimiter.js'
import { uploadAvatar } from '../middleware/upload.js'

const router = Router()

router.route('/register').post(rateLimit(authRateLimiter), userController.register)
router.route('/confirmation/:token').put(userController.confirmation)
router.route('/login').post(rateLimit(authRateLimiter, 'Too many login attempts. Please try again in 15 minutes.'), userController.login)
router.route('/google-login').post(rateLimit(authRateLimiter), userController.googleLogin)
router.route('/self-identification').get(authentication, userController.selfIdentification)
router.route('/logout').put(authenticationAllowLocked, userController.logout)
router.route('/refresh-token').post(userController.refreshToken)
router.route('/forgot-password').post(rateLimit(authRateLimiter), userController.forgotPassword)
router.route('/reset-password/:token').post(rateLimit(authRateLimiter), userController.resetPassword)
router.route('/change-password').put(authentication, userController.changePassword)
router.route('/resend-verification').post(rateLimit(authRateLimiter), userController.resendVerification)
router.route('/avatar').put(authentication, uploadAvatar, userController.updateAvatar)
router.route('/hard-reset').post(authentication, userController.hardReset)
router.route('/me').delete(authentication, userController.deleteAccount)
router.route('/export').get(authentication, rateLimit(exportRateLimiter), userController.exportData)
router.route('/storage-stats').get(authentication, userController.storageStats)

export default router
