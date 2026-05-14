import { Router } from 'express'
import onboardingController from '../controller/onboardingController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.post('/complete', authentication, onboardingController.complete)
router.post('/skip', authentication, onboardingController.skip)

export default router
