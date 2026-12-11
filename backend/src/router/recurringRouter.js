import { Router } from 'express'
import recurringController from '../controller/recurringController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/').post(authentication, recurringController.createRecurringTask).get(authentication, recurringController.getRecurringTasks)

router.route('/:id').patch(authentication, recurringController.updateRecurringTask).delete(authentication, recurringController.deleteRecurringTask)

router.route('/:id/pay').post(authentication, recurringController.payRecurringTask)

router.route('/:id/toggle').patch(authentication, recurringController.toggleTaskStatus)

router.route('/:id/history').get(authentication, recurringController.getRecurringHistory)

export default router
