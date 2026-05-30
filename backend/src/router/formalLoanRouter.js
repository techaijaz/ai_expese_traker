import { Router } from 'express'
import formalLoanController from '../controller/formalLoanController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/').post(authentication, formalLoanController.createLoan).get(authentication, formalLoanController.getLoans)

router.route('/pay-emi').post(authentication, formalLoanController.payEMI)

router.route('/prepay').post(authentication, formalLoanController.prepayLoan)

router.route('/simulate-prepayment').post(authentication, formalLoanController.simulatePrepayment)

router
    .route('/:id')
    .get(authentication, formalLoanController.getLoanDetails)
    .patch(authentication, formalLoanController.updateLoan)
    .delete(authentication, formalLoanController.deleteLoan)

export default router
