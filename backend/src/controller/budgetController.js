import databaseService from '../service/databaseService.js'
import budgetService from '../service/budgetService.js'
import budgetModel from '../model/budgetModel.js'
import categoryModel from '../model/categoryModel.js'
import { validateJoiSchema, validationBudgetBody, validationUpdateBudgetBody, validationIdParam } from '../service/validationService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import logger from '../util/logger.js'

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
            const user = req.authenticatedUser
            const plan = user.role === 'admin' || user.plan === 'pro' ? 'pro' : 'basic'

            // Limit check
            const count = await databaseService.countBudgets({ userId, isActive: 1 })
            const limit = plan === 'basic' ? 1 : 100
            if (count >= limit) {
                return httpError(next, new Error(`${plan.toUpperCase()} plan limit reached for budgets (${limit}).`), req, 403)
            }

            // Resolve public category ID to internal ID
            const category = await categoryModel.findByPublicIdInternal(value.categoryId, userId)
            if (!category) {
                return httpError(next, new Error('Category not found'), req, 404)
            }
            const internalCategoryId = category.id

            // Check if budget already exists for this category
            const existing = await databaseService.findBudget({ userId, categoryId: internalCategoryId, isActive: 1 })
            if (existing) {
                return httpError(next, new Error('A budget already exists for this category. Please update the existing one.'), req, 409)
            }

            const { amount, period, alertThreshold, rollover, notes } = value

            const result = await databaseService.createBudget({
                userId,
                categoryId: internalCategoryId,
                amount,
                period,
                alertThreshold,
                rollover,
                notes
            })

            // Trigger progress update for current month
            await budgetService.updateBudgetProgress(userId, internalCategoryId, new Date())

            logger.audit('BUDGET_CREATED', { userId: req.authenticatedUser.publicId, categoryId: internalCategoryId, amount })

            httpResponse(req, res, 201, 'Financial budget established!', result)
        } catch (error) {
            httpError(next, error, req, 500)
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

            const budget = await databaseService.findBudget({ publicId, userId, isActive: 1 })
            if (!budget) return httpError(next, new Error('Budget not found'), req, 404)

            if (value.categoryId) {
                const category = await categoryModel.findByPublicIdInternal(value.categoryId, userId)
                if (!category) return httpError(next, new Error('Category not found'), req, 404)
                value.categoryId = category.id
            }

            const updatedBudget = await databaseService.updateBudget(publicId, userId, value)

            // Trigger progress update if amount or period changed (or just always to be safe)
            if (value.amount || value.period) {
                // We need the internal categoryId
                const internalBudget = await budgetModel.findByPublicIdInternal(publicId, userId)
                const fullBudget = await budgetModel.findByIdInternal(internalBudget.id, userId)
                await budgetService.updateBudgetProgress(userId, fullBudget.categoryId, new Date())
            }

            logger.audit('BUDGET_UPDATED', { userId: req.authenticatedUser.publicId, publicId })

            httpResponse(req, res, 200, 'Budget metrics updated!', updatedBudget)
        } catch (error) {
            httpError(next, error, req, 500)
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
     *     responses:
     *       200:
     *         description: Budget performance retrieved
     */
    getBudgetPerformance: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const progress = await budgetService.getBudgetProgress(userId)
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
