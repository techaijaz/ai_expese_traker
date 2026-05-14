import { Router } from 'express'
import budgetController from '../controller/budgetController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/').post(authentication, budgetController.createBudget)

router.route('/performance').get(authentication, budgetController.getBudgetPerformance)

router.route('/:id').patch(authentication, budgetController.updateBudget).delete(authentication, budgetController.deleteBudget)

export default router
