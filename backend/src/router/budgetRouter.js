import { Router } from 'express'
import budgetController from '../controller/budgetController.js'
import authentication from '../middleware/authentication.js'
import { checkBudgetLimit } from '../middleware/subscriptionMiddleware.js'

const router = Router()

router.route('/').post(authentication, checkBudgetLimit, budgetController.createBudget)

router.route('/performance').get(authentication, budgetController.getBudgetPerformance)

router.route('/:id').patch(authentication, budgetController.updateBudget).delete(authentication, budgetController.deleteBudget)

export default router
