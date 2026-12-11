import databaseService from '../service/databaseService.js'
import {
    validateJoiSchema,
    validationFormalLoanBody,
    validationIdParam,
    validationFormalLoanEMIPayBody,
    validationFormalLoanPrepayBody,
    validationFormalLoanSimulateBody
} from '../service/validationService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import logger from '../util/logger.js'
import { clientNow, clientOffset } from '../util/clientTime.js'

/** The person's own date today. */
const today = (req) => clientNow(clientOffset(req)).format('YYYY-MM-DD')

/**
 * @openapi
 * tags:
 *   name: FormalLoans
 *   description: Management of formal loans (Bank loans, EMIs, etc.)
 */

export default {
    /**
     * @openapi
     * /formal-loans:
     *   post:
     *     tags: [FormalLoans]
     *     summary: Create a new formal loan
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/FormalLoan'
     *     responses:
     *       201:
     *         description: Formal loan created and schedule generated
     *       422:
     *         description: Validation error
     */
    createLoan: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationFormalLoanBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const result = await databaseService.createFormalLoan(userId, value, today(req))
            logger.audit('FORMAL_LOAN_CREATED', { userId: req.authenticatedUser.publicId, loanId: result.publicId, amount: value.principal })
            httpResponse(req, res, 201, 'Formal loan created and schedule generated', result)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /formal-loans:
     *   get:
     *     tags: [FormalLoans]
     *     summary: Get all formal loans for the authenticated user
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: List of formal loans
     */
    getLoans: async (req, res, next) => {
        try {
            const loans = await databaseService.getFormalLoans(req.authenticatedUser.id)
            httpResponse(req, res, 200, 'Loans retrieved', loans)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /formal-loans/{id}:
     *   get:
     *     tags: [FormalLoans]
     *     summary: Get details of a specific formal loan
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema: { type: string }
     *     responses:
     *       200:
     *         description: Loan details retrieved
     *       404:
     *         description: Loan not found
     */
    getLoanDetails: async (req, res, next) => {
        try {
            const { error: idError } = validateJoiSchema(validationIdParam, req.params)
            if (idError) return httpError(next, new Error(idError), req, 400)

            const { id } = req.params
            const result = await databaseService.getFormalLoanDetails(id, req.authenticatedUser.id)
            if (!result) return httpError(next, new Error('Loan not found'), req, 404)

            httpResponse(req, res, 200, 'Loan details retrieved', result)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /formal-loans/pay-emi:
     *   post:
     *     tags: [FormalLoans]
     *     summary: Process an EMI payment
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/FormalLoanEMIPay'
     *     responses:
     *       200:
     *         description: EMI payment processed successfully
     */
    payEMI: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationFormalLoanEMIPayBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const { scheduleId, accountId } = value
            const result = await databaseService.payFormalLoanEMI(req.authenticatedUser.id, scheduleId, accountId)
            logger.audit('FORMAL_LOAN_EMI_PAID', { userId: req.authenticatedUser.publicId, scheduleId, accountId })
            httpResponse(req, res, 200, 'EMI payment processed successfully', result)
        } catch (error) {
            const status = ['Installment not found', 'Loan not found'].includes(error.message) ? 404 : 500
            httpError(next, error, req, status)
        }
    },

    /**
     * @openapi
     * /formal-loans/prepay:
     *   post:
     *     tags: [FormalLoans]
     *     summary: Process a loan prepayment
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/FormalLoanPrepay'
     *     responses:
     *       200:
     *         description: Prepayment processed and schedule updated
     */
    prepayLoan: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationFormalLoanPrepayBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const result = await databaseService.prepayFormalLoan(req.authenticatedUser.id, value)
            logger.audit('FORMAL_LOAN_PREPAYMENT', { userId: req.authenticatedUser.publicId, loanId: value.loanId, amount: value.amount })
            httpResponse(req, res, 200, 'Prepayment processed and schedule updated', result)
        } catch (error) {
            httpError(next, error, req, error.message === 'Loan not found' ? 404 : 500)
        }
    },

    /**
     * @openapi
     * /formal-loans/simulate:
     *   post:
     *     tags: [FormalLoans]
     *     summary: Simulate a loan prepayment
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/FormalLoanSimulate'
     *     responses:
     *       200:
     *         description: Simulation completed
     */
    simulatePrepayment: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationFormalLoanSimulateBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const { loanId, extraAmount } = value
            const userId = req.authenticatedUser.id

            const result = await databaseService.simulateFormalLoanPrepayment(userId, loanId, extraAmount)

            httpResponse(req, res, 200, 'Simulation completed', result)
        } catch (error) {
            httpError(next, error, req, error.message === 'Loan not found' ? 404 : 500)
        }
    },

    /**
     * @openapi
     * /formal-loans/{id}:
     *   patch:
     *     tags: [FormalLoans]
     *     summary: Update a formal loan
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema: { type: string }
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/FormalLoan'
     *     responses:
     *       200:
     *         description: Formal loan updated
     *       404:
     *         description: Loan not found
     */
    updateLoan: async (req, res, next) => {
        try {
            const { error: idError } = validateJoiSchema(validationIdParam, req.params)
            if (idError) return httpError(next, new Error(idError), req, 400)

            const { error, value } = validateJoiSchema(validationFormalLoanBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const { id } = req.params
            const userId = req.authenticatedUser.id

            const result = await databaseService.updateFormalLoan(id, userId, value, today(req))
            logger.audit('FORMAL_LOAN_UPDATED', { userId: req.authenticatedUser.publicId, loanId: id })
            httpResponse(req, res, 200, 'Formal loan updated', result)
        } catch (error) {
            httpError(next, error, req, error.message === 'Loan not found' ? 404 : 500)
        }
    },

    /**
     * @openapi
     * /formal-loans/{id}:
     *   delete:
     *     tags: [FormalLoans]
     *     summary: Delete a formal loan
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema: { type: string }
     *     responses:
     *       200:
     *         description: Formal loan deleted
     *       404:
     *         description: Loan not found
     */
    deleteLoan: async (req, res, next) => {
        try {
            const { error: idError } = validateJoiSchema(validationIdParam, req.params)
            if (idError) return httpError(next, new Error(idError), req, 400)

            const { id } = req.params
            const userId = req.authenticatedUser.id

            await databaseService.deleteFormalLoan(id, userId)
            logger.audit('FORMAL_LOAN_DELETED', { userId: req.authenticatedUser.publicId, loanId: id })
            httpResponse(req, res, 200, 'Formal loan deleted', null)
        } catch (error) {
            httpError(next, error, req, error.message === 'Loan not found' ? 404 : 500)
        }
    }
}
