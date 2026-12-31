import httpResponse from '../util/httpResponse.js'
import httpError from '../util/httpError.js'
import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationCategoryBody, validationUpdateCategoryBody, validationIdParam } from '../service/validationService.js'
import logger from '../util/logger.js'
import categoryModel from '../model/categoryModel.js'
import budgetModel from '../model/budgetModel.js'

const refuse = (clientStatus, message) => Object.assign(new Error(message), { clientStatus })

const categoryController = {
    /**
     * @openapi
     * /categories:
     *   post:
     *     tags: [Categories]
     *     summary: Create a new category
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Category'
     *     responses:
     *       201: { description: Category created }
     *       422: { description: Validation error }
     */
    createCategory: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationCategoryBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id

            const category = await databaseService.createCategory({
                ...value,
                userId
            })

            logger.audit('CATEGORY_CREATED', { userId: req.authenticatedUser.publicId, categoryId: category.publicId, name: category.name })

            const responseData = { ...category, id: category.publicId }
            delete responseData.publicId
            httpResponse(req, res, 201, 'Category created successfully', responseData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /categories:
     *   get:
     *     tags: [Categories]
     *     summary: Get all categories grouped by type
     *     responses:
     *       200: { description: Categories retrieved }
     */
    getAllCategories: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const categories = await databaseService.getCategoriesByUserId(userId)

            const grouped = categories.reduce(
                (acc, cat) => {
                    const mappedCat = { ...cat, id: cat.publicId }
                    if (acc[mappedCat.type]) {
                        acc[mappedCat.type].push(mappedCat)
                    }
                    return acc
                },
                { INCOME: [], EXPENSE: [], TRANSFER: [] }
            )

            httpResponse(req, res, 200, 'Categories retrieved successfully', {
                grouped
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /categories/{id}:
     *   put:
     *     tags: [Categories]
     *     summary: Update a category
     *     parameters:
     *       - name: id
     *         in: path
     *         required: true
     *         schema: { type: string }
     *     requestBody:
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/CategoryUpdate'
     *     responses:
     *       200: { description: Category updated }
     *       404: { description: Category not found }
     */
    updateCategory: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const { error, value } = validateJoiSchema(validationUpdateCategoryBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const categoryId = req.params.id

            // A budget counts an expense category and its subcategories, so a move or a type change must not break that
            const category = await databaseService.inUserTransaction(userId, async (connection) => {
                if ('parentId' in value || value.type) {
                    const current = await categoryModel.findByPublicIdInternal(categoryId, userId, connection)
                    if (!current) throw refuse(404, 'Category not found')
                    const parent = value.parentId ? await categoryModel.findByPublicIdInternal(value.parentId, userId, connection) : null
                    if (value.parentId && !parent) throw refuse(404, 'Parent category not found')
                    const ids = [current.id, ...(parent ? [parent.id] : [])]
                    const budgets = (await budgetModel.findForCategory(userId, ids, connection)).map((b) => b.categoryId)
                    if (value.type && value.type !== 'EXPENSE' && current.type === 'EXPENSE' && budgets.includes(current.id)) {
                        throw refuse(409, 'This category has a budget. Remove the budget before changing its type.')
                    }
                    if (parent && budgets.includes(current.id) && budgets.includes(parent.id)) {
                        throw refuse(409, `${parent.name} already has a budget that would count this one too. Remove one of the budgets first.`)
                    }
                    if ('parentId' in value) value.parentId = parent ? parent.id : null
                }
                return categoryModel.update(categoryId, userId, value, connection)
            })
            if (!category) return httpError(next, new Error('Category not found'), req, 404)

            logger.audit('CATEGORY_UPDATED', { userId: req.authenticatedUser.publicId, categoryId, updatedFields: Object.keys(value) })

            const responseData = { ...category, id: category.publicId }
            delete responseData.publicId
            httpResponse(req, res, 200, 'Category updated successfully', responseData)
        } catch (error) {
            httpError(next, error, req, error.clientStatus || 500)
        }
    },

    /**
     * @openapi
     * /categories/{id}:
     *   delete:
     *     tags: [Categories]
     *     summary: Delete a category and its subcategories
     *     parameters:
     *       - name: id
     *         in: path
     *         required: true
     *         schema: { type: string }
     *     responses:
     *       200: { description: Category deleted }
     *       404: { description: Category not found }
     */
    deleteCategory: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const userId = req.authenticatedUser.id
            const categoryId = req.params.id

            // Its budget (and its subcategories' budgets) go with it, in one step; the budget would hide otherwise
            const found = await databaseService.inUserTransaction(userId, async (connection) => {
                const current = await categoryModel.findByPublicIdInternal(categoryId, userId, connection)
                if (!current) return false
                await budgetModel.deactivateForCategory(current.id, userId, connection)
                // subcategories first: they are found through their parent, which is still live here
                await categoryModel.deleteSubCategories(categoryId, userId, connection)
                await categoryModel.delete(categoryId, userId, connection)
                return true
            })
            if (!found) return httpError(next, new Error('Category not found'), req, 404)

            logger.audit('CATEGORY_DELETED', { userId: req.authenticatedUser.publicId, categoryId })

            httpResponse(req, res, 200, 'Category deleted successfully', { id: categoryId })
        } catch (error) {
            httpError(next, error, req, error.clientStatus || 500)
        }
    }
}

export default categoryController
