import adminModel from '../model/adminModel.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import responseMessage from '../constant/responseMessage.js'

export default {
    getStats: async (req, res, next) => {
        try {
            // Ensure the user is an admin
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }

            const statsData = await adminModel.getStats()
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, statsData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getUsers: async (req, res, next) => {
        try {
            // Ensure the user is an admin
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }

            const page = parseInt(req.query.page) || 1
            const limit = parseInt(req.query.limit) || 10
            const search = req.query.search || ''

            const usersData = await adminModel.getUsers(page, limit, search)
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, usersData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getUserDetails: async (req, res, next) => {
        try {
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }

            const { userId } = req.params
            const userData = await adminModel.getUserDetails(userId)
            
            if (!userData) {
                return httpError(next, new Error('User not found'), req, 404)
            }
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, userData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    updateUserRole: async (req, res, next) => {
        try {
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }

            const { userId } = req.params
            const { role } = req.body
            
            if (!role || !['admin', 'user'].includes(role)) {
                return httpError(next, new Error('Invalid role specified'), req, 400)
            }

            const success = await adminModel.updateUserRole(userId, role)
            
            if (!success) {
                return httpError(next, new Error('User not found or role not updated'), req, 404)
            }
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, { message: 'Role updated successfully' })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    updateUserBlockStatus: async (req, res, next) => {
        try {
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }

            const { userId } = req.params
            const { isBlocked } = req.body
            
            if (typeof isBlocked !== 'boolean') {
                return httpError(next, new Error('Invalid block status specified'), req, 400)
            }

            const success = await adminModel.updateUserBlockStatus(userId, isBlocked)
            
            if (!success) {
                return httpError(next, new Error('User not found or status not updated'), req, 404)
            }
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, { message: `User ${isBlocked ? 'blocked' : 'unblocked'} successfully` })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    deleteUser: async (req, res, next) => {
        try {
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }

            const { userId } = req.params

            // Optionally prevent deleting self
            if (req.authenticatedUser.id === parseInt(userId)) {
                return httpError(next, new Error('Cannot delete your own admin account'), req, 400)
            }

            const success = await adminModel.deleteUser(userId)
            
            if (!success) {
                return httpError(next, new Error('User not found or could not be deleted'), req, 404)
            }
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, { message: 'User deleted successfully' })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getPendingPayments: async (req, res, next) => {
        try {
            // Ensure the user is an admin
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }

            const paymentsData = await adminModel.getPendingPayments()
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, paymentsData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    verifyPayment: async (req, res, next) => {
        try {
            // Ensure the user is an admin
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }

            const { paymentId, status, rejectionReason } = req.body

            if (!paymentId || !status) {
                return httpError(next, new Error('Missing paymentId or status'), req, 400)
            }

            await adminModel.verifyPayment(paymentId, status, rejectionReason)
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, { message: 'Payment verification status updated' })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getSystemSettings: async (req, res, next) => {
        try {
            // Ensure the user is an admin
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }

            const settings = await adminModel.getSystemSettings()
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, settings)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    updateSystemSettings: async (req, res, next) => {
        try {
            // Ensure the user is an admin
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }

            const settings = req.body
            await adminModel.updateSystemSettings(settings)
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, { message: 'Settings updated successfully' })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
