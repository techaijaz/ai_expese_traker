import { Router } from 'express'
import netWorthController from '../controller/netWorthController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.use(authentication)

router.get('/', netWorthController.getNetWorth)
router.get('/history', netWorthController.getNetWorthHistory)
router.get('/outlook', netWorthController.getOutlook)
router.post('/analyze', netWorthController.analyze)

export default router
