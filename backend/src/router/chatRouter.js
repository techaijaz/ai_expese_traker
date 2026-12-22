import { Router } from 'express'
import chatController from '../controller/chatController.js'
import authentication from '../middleware/authentication.js'
import rateLimit from '../middleware/rateLimit.js'
import { aiRateLimiter, byUser } from '../config/rateLimiter.js'

const router = Router()

router.route('/').post(authentication, rateLimit(aiRateLimiter, 'Too many AI requests. Please wait a minute and try again.', byUser), chatController.handleChat)

export default router
