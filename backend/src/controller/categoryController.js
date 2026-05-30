import httpResponse from '../util/httpResponse.js'
import httpError from '../util/httpError.js'
import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationCategoryBody, validationUpdateCategoryBody, validationIdParam } from '../service/validationService.js'
import logger from '../util/logger.js'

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
            const user = req.authenticatedUser
            const plan = user.role === 'admin' || user.plan === 'pro' ? 'pro' : 'basic'
            const count = await databaseService.countCategories(userId)
            const limit = plan === 'basic' ? 10 : 100

            if (count >= limit) {
                return httpError(next, new Error(`${plan.toUpperCase()} plan limit reached for categories (${limit}).`), req, 403)
            }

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

            const category = await databaseService.updateCategory(categoryId, userId, value)
            if (!category) return httpError(next, new Error('Category not found'), req, 404)

            logger.audit('CATEGORY_UPDATED', { userId: req.authenticatedUser.publicId, categoryId, updatedFields: Object.keys(value) })

            const responseData = { ...category, id: category.publicId }
            delete responseData.publicId
            httpResponse(req, res, 200, 'Category updated successfully', responseData)
        } catch (error) {
            httpError(next, error, req, 500)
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

            const category = await databaseService.deleteCategory(categoryId, userId)
            if (!category) return httpError(next, new Error('Category not found'), req, 404)

            // Delete sub-categories
            await databaseService.deleteSubCategories(categoryId, userId)

            logger.audit('CATEGORY_DELETED', { userId: req.authenticatedUser.publicId, categoryId })

            httpResponse(req, res, 200, 'Category deleted successfully', { id: categoryId })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}

export default categoryController
