import { Router } from 'express'
import recurringController from '../controller/recurringController.js'
import authentication from '../middleware/authentication.js'
import { checkProFeature } from '../middleware/subscriptionMiddleware.js'

const router = Router()

router.route('/').post(authentication, checkProFeature, recurringController.createRecurringTask).get(authentication, recurringController.getRecurringTasks)

router.route('/:id').patch(authentication, recurringController.updateRecurringTask).delete(authentication, recurringController.deleteRecurringTask)

router.route('/:id/toggle').patch(authentication, recurringController.toggleTaskStatus)

router.route('/:id/history').get(authentication, recurringController.getRecurringHistory)

export default router
