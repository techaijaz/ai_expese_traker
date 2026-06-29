import { Router } from 'express'
import categoryController from '../controller/categoryController.js'
import authentication from '../middleware/authentication.js'
import { checkCategoryLimit } from '../middleware/subscriptionMiddleware.js'

const router = Router()

router.route('/').post(authentication, checkCategoryLimit, categoryController.createCategory).get(authentication, categoryController.getAllCategories)

router.route('/:id').patch(authentication, categoryController.updateCategory).delete(authentication, categoryController.deleteCategory)

export default router
