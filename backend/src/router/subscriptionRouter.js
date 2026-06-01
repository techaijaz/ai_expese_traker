import { Router } from 'express'
import subscriptionController from '../controller/subscriptionController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

// Route: /api/v1/subscription/config
router.route('/config').get(authentication, subscriptionController.getConfig)

// Route: /api/v1/subscription/submit-manual
router.route('/submit-manual').post(authentication, subscriptionController.submitManualPayment)

export default router
