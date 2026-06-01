import { Router } from 'express'
import adminController from '../controller/adminController.js'

const router = Router()

// Route: /api/v1/admin/stats
router.route('/stats').get(adminController.getStats)

// Route: /api/v1/admin/users
router.route('/users').get(adminController.getUsers)

// Route: /api/v1/admin/users/:userId
router.route('/users/:userId')
    .get(adminController.getUserDetails)
    .delete(adminController.deleteUser)

// Route: /api/v1/admin/users/:userId/role
router.route('/users/:userId/role').put(adminController.updateUserRole)

// Route: /api/v1/admin/users/:userId/block
router.route('/users/:userId/block').put(adminController.updateUserBlockStatus)

// Route: /api/v1/admin/payments/pending
router.route('/payments/pending').get(adminController.getPendingPayments)

// Route: /api/v1/admin/payments/verify
router.route('/payments/verify').post(adminController.verifyPayment)

// Route: /api/v1/admin/settings
router.route('/settings')
    .get(adminController.getSystemSettings)
    .patch(adminController.updateSystemSettings)

export default router
