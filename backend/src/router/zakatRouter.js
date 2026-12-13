import { Router } from 'express'
import zakatController from '../controller/zakatController.js'
import authentication from '../middleware/authentication.js'

const router = Router()
router.use(authentication)

router.get('/', zakatController.getZakat)
router.put('/rules', zakatController.saveRules)
router.post('/payments', zakatController.addPayment)
router.delete('/payments/:id', zakatController.deletePayment)

export default router
