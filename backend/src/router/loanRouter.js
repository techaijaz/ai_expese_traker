import { Router } from 'express'
import loanController from '../controller/loanController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/').post(authentication, loanController.createLoan).get(authentication, loanController.getAllLoans)

router.route('/:id').patch(authentication, loanController.updateLoan).delete(authentication, loanController.deleteLoan)

router.route('/:id/settle').post(authentication, loanController.settleLoan)

export default router
