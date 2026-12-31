import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationRecurringBody, validationUpdateRecurringBody, validationIdParam, validationRecurringPayBody, validationRecurringToggleBody } from '../service/validationService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import logger from '../util/logger.js'
import { clientNow, clientOffset } from '../util/clientTime.js'
import nextOccurrence from '../util/nextOccurrence.js'
import dayjs from 'dayjs'

/** The person's own date today. */
const today = (req) => clientNow(clientOffset(req)).format('YYYY-MM-DD')

/** The first date of a rule from today on: dates missed while it was off are skipped, not booked later. */
const firstFromToday = (task, req) => {
    const yesterday = dayjs(today(req)).subtract(1, 'day')
    return dayjs(nextOccurrence(task.startDate || task.nextDueDate, task.frequency, yesterday)).format('YYYY-MM-DD')
}

export default {
    /**
     * @openapi
     * /recurring-transactions:
     *   get:
     *     tags:
     *       - Recurring Transactions
     *     summary: Get all recurring transactions
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Recurring tasks retrieved successfully
     */
    getRecurringTasks: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const tasks = await databaseService.getRecurringsByUserId(userId)
            httpResponse(req, res, 200, 'Recurring tasks retrieved successfully', tasks)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /recurring-transactions:
     *   post:
     *     tags:
     *       - Recurring Transactions
     *     summary: Create a new recurring transaction
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Recurring'
     *     responses:
     *       201:
     *         description: Recurring task created successfully
     *       422:
     *         description: Validation error
     */
    createRecurringTask: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { body } = req

            const { error, value } = validateJoiSchema(validationRecurringBody, body)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }
            if (value.startDate < today(req)) return httpError(next, new Error('Start date cannot be in the past'), req, 422)

            const payload = {
                ...value,
                userId,
                nextDueDate: value.startDate, // Initialize nextDueDate as startDate
                categoryId: value.categoryId === '' ? null : value.categoryId,
                toAccountId: value.toAccountId === '' ? null : value.toAccountId
            }

            // one user lock, so a job run or another request never sees half of this
            const task = await databaseService.inUserTransaction(userId, (connection) => databaseService.createRecurring(payload, connection))

            logger.audit('RECURRING_TASK_CREATED', { userId: req.authenticatedUser.publicId, taskId: task.publicId, title: task.title })

            httpResponse(req, res, 201, 'Recurring task created successfully', task)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /recurring-transactions/{id}:
     *   patch:
     *     tags:
     *       - Recurring Transactions
     *     summary: Update a recurring transaction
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
     *             $ref: '#/components/schemas/RecurringUpdate'
     *     responses:
     *       200:
     *         description: Recurring task updated successfully
     *       404:
     *         description: Task not found
     *       422:
     *         description: Validation error
     */
    updateRecurringTask: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const userId = req.authenticatedUser.id
            const taskId = req.params.id
            const { body } = req

            const { error, value } = validateJoiSchema(validationUpdateRecurringBody, body)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const sanitizedValue = {
                ...value
            }
            if (value.categoryId !== undefined) sanitizedValue.categoryId = value.categoryId === '' ? null : value.categoryId
            if (value.toAccountId !== undefined) sanitizedValue.toAccountId = value.toAccountId === '' ? null : value.toAccountId

            // A new next date also becomes the day later dates are counted from
            if (value.nextDueDate) {
                if (value.nextDueDate < today(req)) return httpError(next, new Error('The next date cannot be in the past'), req, 422)
                sanitizedValue.startDate = value.nextDueDate
            }

            const success = await databaseService.inUserTransaction(userId, async (connection) => {
                // Turning a late manual rule automatic would book every missed date at once: skip them, as a resume does
                if (value.entryType === 'auto' && !value.nextDueDate) {
                    const current = await databaseService.findRecurringById(taskId, userId, connection)
                    if (current && current.entryType === 'manual' && current.nextDueDate < today(req)) sanitizedValue.nextDueDate = firstFromToday({ ...current, frequency: value.frequency || current.frequency }, req)
                }
                return databaseService.updateRecurring(taskId, userId, sanitizedValue, connection)
            })
            if (!success) {
                return httpError(next, new Error('Task not found'), req, 404)
            }

            const task = await databaseService.findRecurringById(taskId, userId)
            logger.audit('RECURRING_TASK_UPDATED', { userId: req.authenticatedUser.publicId, taskId, updatedFields: Object.keys(value) })
            httpResponse(req, res, 200, 'Recurring task updated successfully', task)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /recurring-transactions/{id}:
     *   delete:
     *     tags:
     *       - Recurring Transactions
     *     summary: Delete a recurring transaction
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
     *         description: Recurring task deleted successfully
     *       404:
     *         description: Task not found
     *       422:
     *         description: Validation error
     */
    deleteRecurringTask: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const userId = req.authenticatedUser.id
            const taskId = req.params.id

            const success = await databaseService.deleteRecurring(taskId, userId)
            if (!success) {
                return httpError(next, new Error('Task not found'), req, 404)
            }

            logger.audit('RECURRING_TASK_DELETED', { userId: req.authenticatedUser.publicId, taskId })

            httpResponse(req, res, 200, 'Recurring task deleted successfully')
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /recurring-transactions/{id}/pay:
     *   post:
     *     tags:
     *       - Recurring Transactions
     *     summary: Mark the due payment as paid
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
     *             type: object
     *             properties:
     *               dueDate:
     *                 type: string
     *                 format: date
     *     responses:
     *       200:
     *         description: Payment recorded
     *       400:
     *         description: Already recorded, paused, or the account cannot pay
     *       404:
     *         description: Task not found
     */
    payRecurringTask: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const { error, value } = validateJoiSchema(validationRecurringPayBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const result = await databaseService.payRecurring(req.authenticatedUser.id, req.params.id, value.dueDate)

            logger.audit('RECURRING_TASK_PAID', { userId: req.authenticatedUser.publicId, taskId: req.params.id, dueDate: value.dueDate })

            httpResponse(req, res, 200, 'Payment recorded', result)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /recurring-transactions/{id}/toggle:
     *   patch:
     *     tags:
     *       - Recurring Transactions
     *     summary: Toggle recurring transaction status (Active/Paused)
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
     *         description: Task status updated
     *       404:
     *         description: Task not found
     *       422:
     *         description: Validation error
     */
    toggleTaskStatus: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const { error, value } = validateJoiSchema(validationRecurringToggleBody, req.body || {})
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const taskId = req.params.id

            const done = await databaseService.inUserTransaction(userId, async (connection) => {
                const task = await databaseService.findRecurringById(taskId, userId, connection)
                if (!task) throw Object.assign(new Error('Task not found'), { clientStatus: 404 })

                // With a wanted status a repeated request changes nothing; without one it flips, as older apps expect
                const newStatus = value.status ?? (Number(task.status) === 1 ? 0 : 1)
                const change = { status: newStatus }
                if (newStatus === Number(task.status)) return { task, change: {} }
                if (newStatus === 1) {
                    for (const used of [task.account, task.toAccount].filter(Boolean)) {
                        const account = await databaseService.findAccountById(used.publicId, userId, connection)
                        if (!account || Number(account.isActive) === 0) {
                            throw Object.assign(new Error(`${used.name} is inactive or deleted`), { clientStatus: 400 })
                        }
                    }
                    // Dates missed while paused are skipped, not booked all at once
                    if (task.nextDueDate < today(req)) change.nextDueDate = firstFromToday(task, req)
                }
                await databaseService.updateRecurring(taskId, userId, change, connection)
                return { task, change }
            })

            const status = done.change.status ?? Number(done.task.status)
            logger.audit('RECURRING_TASK_TOGGLED', { userId: req.authenticatedUser.publicId, taskId, status: status === 1 ? 'ACTIVE' : 'PAUSED' })

            httpResponse(req, res, 200, `Task status updated to ${status === 1 ? 'ACTIVE' : 'PAUSED'}`, { ...done.task, ...done.change })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /recurring-transactions/{id}/history:
     *   get:
     *     tags:
     *       - Recurring Transactions
     *     summary: Get transaction history for a recurring task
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
     *         description: Recurring history retrieved successfully
     *       422:
     *         description: Validation error
     */
    getRecurringHistory: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const userId = req.authenticatedUser.id
            const taskId = req.params.id

            const task = await databaseService.findRecurringById(taskId, userId)
            if (!task) return httpError(next, new Error('Task not found'), req, 404)
            const transactions = await databaseService.getTransactionsByRecurringId(taskId, userId)
            httpResponse(req, res, 200, 'Recurring history retrieved successfully', transactions)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
