import { Router } from 'express'
import transactionController from '../controller/transactionController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/').post(authentication, transactionController.addTransaction).get(authentication, transactionController.getAllTransactions)

router.route('/gettotals').get(authentication, transactionController.getTotals)

router.route('/:id').patch(authentication, transactionController.editTransaction).delete(authentication, transactionController.deleteTransaction)

export default router
