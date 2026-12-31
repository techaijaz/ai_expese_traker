import databaseService from '../service/databaseService.js'
import budgetService from '../service/budgetService.js'
import categoryModel from '../model/categoryModel.js'
import { validateJoiSchema, validationBudgetBody, validationUpdateBudgetBody, validationIdParam } from '../service/validationService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import logger from '../util/logger.js'
import { clientOffset } from '../util/clientTime.js'

export default {
    /**
     * @openapi
     * /budget:
     *   post:
     *     tags:
     *       - Budgets
     *     summary: Create a new budget
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Budget'
     *     responses:
     *       201:
     *         description: Budget created successfully
     *       403:
     *         description: Plan limit reached
     *       422:
     *         description: Validation error
     */
    createBudget: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationBudgetBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id

            // Resolve public category ID to internal ID
            // One user lock: two requests take turns, so neither misses the other's budget
            const { result, internalCategoryId } = await databaseService.inUserTransaction(userId, async (connection) => {
                const category = await categoryModel.findByPublicIdInternal(value.categoryId, userId, connection)
                if (!category) throw Object.assign(new Error('Category not found'), { clientStatus: 404 })
                await budgetService.assertRoom(userId, category, null, connection)
                const created = await databaseService.createBudget(
                    { userId, categoryId: category.id, amount: value.amount, notes: value.notes },
                    connection
                )
                return { result: created, internalCategoryId: category.id }
            })

            logger.audit('BUDGET_CREATED', { userId: req.authenticatedUser.publicId, categoryId: internalCategoryId, amount: value.amount })

            // the numeric id stays inside the server
            const { id: _id, ...safe } = result
            httpResponse(req, res, 201, 'Financial budget established!', safe)
        } catch (error) {
            httpError(next, error, req, error.clientStatus || 500)
        }
    },

    /**
     * @openapi
     * /budget/{id}:
     *   patch:
     *     tags:
     *       - Budgets
     *     summary: Update an existing budget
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
     *             $ref: '#/components/schemas/BudgetUpdate'
     *     responses:
     *       200:
     *         description: Budget updated successfully
     *       404:
     *         description: Budget not found
     */
    updateBudget: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const { error, value } = validateJoiSchema(validationUpdateBudgetBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const { id: publicId } = req.params
            const userId = req.authenticatedUser.id

            const updatedBudget = await databaseService.inUserTransaction(userId, async (connection) => {
                const budget = await databaseService.findBudget({ publicId, userId, isActive: 1 }, connection)
                if (!budget) throw Object.assign(new Error('Budget not found'), { clientStatus: 404 })

                if (value.categoryId) {
                    const category = await categoryModel.findByPublicIdInternal(value.categoryId, userId, connection)
                    if (!category) throw Object.assign(new Error('Category not found'), { clientStatus: 404 })
                    // Only a real move is checked: resending the same category must not block an amount edit
                    if (category.id === budget.categoryId) delete value.categoryId
                    else {
                        await budgetService.assertRoom(userId, category, publicId, connection)
                        value.categoryId = category.id
                    }
                }
                return databaseService.updateBudget(publicId, userId, value, connection)
            })

            logger.audit('BUDGET_UPDATED', { userId: req.authenticatedUser.publicId, publicId })

            httpResponse(req, res, 200, 'Budget metrics updated!', updatedBudget)
        } catch (error) {
            httpError(next, error, req, error.clientStatus || 500)
        }
    },

    /**
     * @openapi
     * /budget/performance:
     *   get:
     *     tags:
     *       - Budgets
     *     summary: Get budget performance
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: query
     *         name: month
     *         schema:
     *           type: string
     *           example: '2026-11'
     *         description: Month to read (YYYY-MM). Defaults to the current month.
     *     responses:
     *       200:
     *         description: Budget performance retrieved
     */
    getBudgetPerformance: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month) ? req.query.month : null
            const progress = await budgetService.getBudgetProgress(userId, clientOffset(req), month)
            httpResponse(req, res, 200, 'Budget performance retrieved', progress)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /budget/{id}:
     *   delete:
     *     tags:
     *       - Budgets
     *     summary: Delete a budget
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
     *         description: Budget deactivated
     */
    deleteBudget: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const { id: publicId } = req.params
            const userId = req.authenticatedUser.id

            const budget = await databaseService.findBudget({ publicId, userId, isActive: 1 })
            if (!budget) return httpError(next, new Error('Budget not found'), req, 404)

            await databaseService.updateBudget(publicId, userId, { isActive: 0 })

            logger.audit('BUDGET_DELETED', { userId: req.authenticatedUser.publicId, publicId })

            httpResponse(req, res, 200, 'Budget module deactivated', null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
