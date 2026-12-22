import { Router } from 'express'
import netWorthController from '../controller/netWorthController.js'
import authentication from '../middleware/authentication.js'
import rateLimit from '../middleware/rateLimit.js'
import { aiRateLimiter, byUser } from '../config/rateLimiter.js'

const router = Router()

router.use(authentication)

router.get('/', netWorthController.getNetWorth)
router.get('/history', netWorthController.getNetWorthHistory)
router.get('/outlook', netWorthController.getOutlook)
router.post('/analyze', rateLimit(aiRateLimiter, 'Too many AI requests. Please wait a minute and try again.', byUser), netWorthController.analyze)

export default router
