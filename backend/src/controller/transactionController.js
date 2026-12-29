import responseMessage from '../constant/responseMessage.js'
import databaseService from '../service/databaseService.js'
import {
    validateJoiSchema,
    validationTransactionBody,
    validationUpdateTransactionBody,
    validationIdParam,
    validationTransactionQuery
} from '../service/validationService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import logger from '../util/logger.js'
import { clientOffset, fromClientTime } from '../util/clientTime.js'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc.js'

dayjs.extend(utc)

/** Inclusive end bound: if client sent midnight (or date-only), cover the full calendar day. */
const endOfFilterDay = (date) => {
    if (!date || Number.isNaN(date.getTime())) return null
    const d = dayjs(date)
    if (d.hour() === 0 && d.minute() === 0 && d.second() === 0) {
        return d.endOf('day').toDate()
    }
    return date
}

/**
 * @openapi
 * tags:
 *   name: Transactions
 *   description: Transaction management and tracking
 */

export default {
    /**
     * @openapi
     * /transactions:
     *   post:
     *     tags: [Transactions]
     *     summary: Add a new transaction
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Transaction'
     *     responses:
     *       201:
     *         description: Transaction added successfully
     *       422:
     *         description: Validation error
     */
    addTransaction: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { body } = req

            // * body validation
            const { error, value } = validateJoiSchema(validationTransactionBody, body)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const payload = {
                ...value,
                userId: userId,
                date: dayjs(value.date).utc().toDate()
            }

            const result = await databaseService.createTransaction(payload)

            // Populate the primary transaction for the frontend
            const populatedTransaction = await databaseService.getPopulatedTransaction(result.transaction.id, userId)

            logger.audit('TRANSACTION_ADDED', {
                userId: req.authenticatedUser.publicId,
                transactionId: result.transaction.publicId,
                amount: value.amount,
                type: value.type
            })

            httpResponse(req, res, 201, responseMessage.SUCCESS, {
                transaction: populatedTransaction,
                updatedAccounts: result.updatedAccounts
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /transactions:
     *   get:
     *     tags: [Transactions]
     *     summary: Get all transactions with filters
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: query
     *         name: search
     *         schema: { type: string }
     *       - in: query
     *         name: dateFrom
     *         schema: { type: string, format: date }
     *       - in: query
     *         name: dateTo
     *         schema: { type: string, format: date }
     *       - in: query
     *         name: categoryId
     *         schema: { type: string }
     *       - in: query
     *         name: accountId
     *         schema: { type: string }
     *       - in: query
     *         name: type
     *         schema: { type: string, enum: [expense, income, transfer, debt, repayment] }
     *       - in: query
     *         name: limit
     *         schema: { type: integer, default: 10 }
     *       - in: query
     *         name: page
     *         schema: { type: integer, default: 1 }
     *     responses:
     *       200:
     *         description: List of transactions
     */
    getAllTransactions: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id

            // * Query validation
            const { error, value } = validateJoiSchema(validationTransactionQuery, req.query)
            if (error) return httpError(next, new Error(error), req, 422)

            const { search, dateFrom, dateTo, categoryId, accountId, type, partyId, limit = 20, page = 1 } = value

            const parsedLimit = Math.max(1, Math.min(parseInt(limit) || 20, 100))
            const parsedPage = Math.max(1, parseInt(page) || 1)

            const offset = clientOffset(req)
            const filters = {
                search,
                dateFrom: dateFrom ? fromClientTime(new Date(dateFrom), offset) : null,
                dateTo: dateTo ? fromClientTime(endOfFilterDay(new Date(dateTo)), offset) : null,
                categoryId,
                accountId,
                type,
                partyId,
                limit: parsedLimit,
                page: parsedPage
            }

            const transactions = await databaseService.getTransactionsByUserId(userId, filters)
            const totalCount = await databaseService.countTransactions(userId, filters)

            httpResponse(req, res, 200, 'Transactions retrieved successfully', {
                transactions,
                pagination: {
                    total: totalCount,
                    page: parsedPage,
                    pages: Math.ceil(totalCount / parsedLimit),
                    limit: parsedLimit
                }
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /transactions/totals:
     *   get:
     *     tags: [Transactions]
     *     summary: Get transaction totals (balance, income, expense)
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Transaction totals
     */
    getTotals: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { totalBalance, totalsIncome, totalsExpense } = await databaseService.getTotals(userId)

            const totals = {
                totalBalance,
                totalsIncome,
                totalsExpense
            }
            httpResponse(req, res, 200, responseMessage.SUCCESS, totals)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /transactions/{id}:
     *   put:
     *     tags: [Transactions]
     *     summary: Edit an existing transaction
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
     *             $ref: '#/components/schemas/TransactionUpdate'
     *     responses:
     *       200:
     *         description: Transaction updated successfully
     *       404:
     *         description: Transaction not found
     */
    editTransaction: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) {
                return httpError(next, new Error(paramError), req, 422)
            }

            const { error, value } = validateJoiSchema(validationUpdateTransactionBody, req.body)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const userId = req.authenticatedUser.id
            const transactionId = req.params.id

            const payload = {
                ...value,
                userId: userId
            }
            if (value.date) payload.date = dayjs(value.date).utc().toDate()
            // an emptied due date is cleared; '' would be refused by the database
            if (value.dueDate === '') payload.dueDate = null

            const transaction = await databaseService.getPopulatedTransaction(transactionId, userId)
            if (!transaction) return httpError(next, new Error('Transaction not found'), req, 404)

            const result = await databaseService.updateTransaction(transactionId, userId, payload, null, { userEdit: true })
            const populatedTransaction = await databaseService.getPopulatedTransaction(transactionId, userId)

            logger.audit('TRANSACTION_UPDATED', { userId: req.authenticatedUser.publicId, transactionId, updatedFields: Object.keys(value) })

            httpResponse(req, res, 200, 'Transaction updated successfully', {
                transaction: populatedTransaction,
                updatedAccounts: result.updatedAccounts || []
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /transactions/{id}:
     *   delete:
     *     tags: [Transactions]
     *     summary: Delete a transaction
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema: { type: string }
     *     responses:
     *       200:
     *         description: Transaction deleted successfully
     *       404:
     *         description: Transaction not found
     */
    deleteTransaction: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const userId = req.authenticatedUser.id
            const transactionId = req.params.id

            const transaction = await databaseService.getPopulatedTransaction(transactionId, userId)
            if (!transaction) return httpError(next, new Error('Transaction not found'), req, 404)

            const result = await databaseService.deleteTransaction(transactionId, userId)

            logger.audit('TRANSACTION_DELETED', { userId: req.authenticatedUser.publicId, transactionId })

            httpResponse(req, res, 200, 'Transaction deleted successfully', result)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
