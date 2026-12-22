import { Router } from 'express'
import adminController from '../controller/adminController.js'
import rateLimit from '../middleware/rateLimit.js'
import { aiTestRateLimiter, byUser } from '../config/rateLimiter.js'

const router = Router()

// Route: /api/v1/admin/stats
router.route('/stats').get(adminController.getStats)

// Route: /api/v1/admin/users
router.route('/users').get(adminController.getUsers)

// Route: /api/v1/admin/users/:userId
router.route('/users/:userId')
    .get(adminController.getUserDetails)
    .delete(adminController.deleteUser)

// Route: /api/v1/admin/users/:userId/role
router.route('/users/:userId/role').put(adminController.updateUserRole)

// Route: /api/v1/admin/users/:userId/block
router.route('/users/:userId/block').put(adminController.updateUserBlockStatus)

// Route: /api/v1/admin/ai-settings  (the Gemini key and model every AI feature uses)
router.route('/ai-settings')
    .get(adminController.getAiSettings)
    .put(rateLimit(aiTestRateLimiter, 'Too many tries. Please wait a minute.', byUser), adminController.saveAiSettings)
    .delete(adminController.removeAiSettings)
router.route('/ai-settings/test').post(rateLimit(aiTestRateLimiter, 'Too many tries. Please wait a minute.', byUser), adminController.testAiSettings)

export default router
