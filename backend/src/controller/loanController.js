import httpResponse from '../util/httpResponse.js'
import httpError from '../util/httpError.js'
import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationLoanBody, validationUpdateLoanBody, validationIdParam } from '../service/validationService.js'
import logger from '../util/logger.js'

export default {
    /**
     * @openapi
     * /loans:
     *   post:
     *     tags:
     *       - Loans
     *     summary: Create a new informal loan/debt record
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Loan'
     *     responses:
     *       201:
     *         description: Loan created successfully
     *       403:
     *         description: Plan limit reached
     *       422:
     *         description: Validation error
     */
    createLoan: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationLoanBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const user = await databaseService.findUserById(userId)
            const plan = user?.role === 'admin' || user?.plan === 'pro' ? 'pro' : 'basic'
            const count = await databaseService.countLoans(userId)
            const limit = plan === 'basic' ? 5 : 100 // Adjusted limit based on project requirements

            if (count >= limit) {
                return httpError(next, new Error(`${plan.toUpperCase()} plan limit reached for personal debt records (${limit}).`), req, 403)
            }

            // Create Transaction via databaseService to ensure ledger sync
            // The databaseService.createTransaction already handles creating the loan record
            const transactionPayload = {
                userId,
                amount: value.amount,
                accountId: value.accountId,
                partyId: value.partyId,
                title: `${value.type === 'LENT' ? 'Money Lent to' : 'Money Borrowed from'} Party`,
                type: 'debt',
                debtType: value.type,
                date: value.date || new Date(),
                interestRate: value.interestRate || 0,
                dueDate: value.dueDate || null
            }

            const result = await databaseService.createTransaction(transactionPayload)

            logger.audit('LOAN_CREATED', { userId: req.authenticatedUser.publicId, transactionId: result.transaction.publicId, amount: value.amount })

            httpResponse(req, res, 201, 'Loan created successfully', {
                transaction: result.transaction,
                updatedAccounts: result.updatedAccounts
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /loans:
     *   get:
     *     tags:
     *       - Loans
     *     summary: Get all informal loans for current user
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Loans retrieved successfully
     */
    getAllLoans: async (req, res, next) => {
        try {
            const loans = await databaseService.getLoansByUserId(req.authenticatedUser.id)
            httpResponse(req, res, 200, 'Loans retrieved successfully', loans)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /loans/{id}:
     *   patch:
     *     tags:
     *       - Loans
     *     summary: Update an informal loan record
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/LoanUpdate'
     *     responses:
     *       200:
     *         description: Loan updated successfully
     *       404:
     *         description: Loan not found
     *       422:
     *         description: Validation error
     */
    updateLoan: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const { error, value } = validateJoiSchema(validationUpdateLoanBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const loan = await databaseService.findLoanById(req.params.id, userId)
            if (!loan) return httpError(next, new Error('Loan not found'), req, 404)

            const txPayload = {
                accountId: value.accountId || loan.accountId,
                partyId: value.partyId || loan.partyId,
                amount: value.amount !== undefined ? value.amount : loan.amount,
                date: value.date || loan.date,
                type: 'debt',
                debtType: value.type || loan.type,
                title: `${(value.type || loan.type) === 'LENT' ? 'Money Lent to' : 'Money Borrowed from'} Party`,
                dueDate: value.dueDate !== undefined ? value.dueDate : loan.dueDate,
                interestRate: value.interestRate !== undefined ? value.interestRate : loan.interestRate
            }

            const result = await databaseService.updateTransaction(loan.transaction?.publicId, userId, txPayload)

            logger.audit('LOAN_UPDATED', { userId: req.authenticatedUser.publicId, loanId: req.params.id, updatedFields: Object.keys(value) })

            httpResponse(req, res, 200, 'Loan updated successfully', {
                transaction: result.transaction
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /loans/{id}:
     *   delete:
     *     tags:
     *       - Loans
     *     summary: Delete an informal loan record
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: Loan deleted successfully
     *       404:
     *         description: Loan not found
     *       422:
     *         description: Validation error
     */
    deleteLoan: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const userId = req.authenticatedUser.id
            const loan = await databaseService.findLoanById(req.params.id, userId)
            if (!loan) return httpError(next, new Error('Loan not found'), req, 404)

            await databaseService.deleteTransaction(loan.transaction?.publicId, userId)

            logger.audit('LOAN_DELETED', { userId: req.authenticatedUser.publicId, loanId: req.params.id })

            httpResponse(req, res, 200, 'Loan deleted successfully', { id: req.params.id })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /loans/{id}/settle:
     *   post:
     *     tags:
     *       - Loans
     *     summary: Settle an informal loan
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: Loan settled successfully
     *       404:
     *         description: Loan not found
     *       422:
     *         description: Validation error
     */
    settleLoan: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const userId = req.authenticatedUser.id
            const result = await databaseService.settleLoan(req.params.id, userId)

            logger.audit('LOAN_SETTLED', { userId: req.authenticatedUser.publicId, loanId: req.params.id })

            httpResponse(req, res, 200, 'Loan settled successfully', result)
        } catch (error) {
            httpError(next, error, req, error.message === 'Loan not found' ? 404 : 500)
        }
    }
}
