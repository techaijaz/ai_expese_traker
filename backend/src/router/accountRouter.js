import { Router } from 'express'
import accountController from '../controller/accountController.js'
import authentication from '../middleware/authentication.js'
import { checkAccountLimit } from '../middleware/subscriptionMiddleware.js'

const router = Router()

router.route('/').post(authentication, checkAccountLimit, accountController.createAccount).get(authentication, accountController.getAllAccounts)

router.route('/:id').patch(authentication, accountController.updateAccount).delete(authentication, accountController.deleteAccount)

router.route('/:id/opening-balance').get(authentication, accountController.getOpeningBalance)

router.route('/transfer-funds').post(authentication, accountController.transferFunds)

router.route('/add-amount/:id').put(authentication, accountController.addAmount)

export default router
