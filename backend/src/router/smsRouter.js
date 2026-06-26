import { Router } from 'express'
import smsController from '../controller/smsController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/webhook')
    .post(authentication, smsController.handleWebhook)

router.route('/:publicId/approve')
    .post(authentication, smsController.approveTransaction)

router.route('/:publicId/reject')
    .post(authentication, smsController.rejectTransaction)

export default router
