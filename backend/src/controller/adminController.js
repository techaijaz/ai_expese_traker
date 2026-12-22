import adminModel from '../model/adminModel.js'
import aiConfigService from '../service/aiConfigService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import responseMessage from '../constant/responseMessage.js'

const MODEL_FORMAT = /^[A-Za-z0-9._:/-]{1,80}$/
const KEY_FORMAT = /^[A-Za-z0-9._-]{20,200}$/

// The key and model come from the request body; a key left out means "keep the one in use".
const readAiBody = (body) => {
    const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : ''
    const model = typeof body?.model === 'string' ? body.model.trim() : ''
    if (apiKey && !KEY_FORMAT.test(apiKey)) return { error: 'This does not look like an API key (letters, digits, . - and _ only).' }
    if (!MODEL_FORMAT.test(model)) return { error: 'Enter the model name, for example gemini-2.5-flash.' }
    return { apiKey: apiKey || null, model }
}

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

            const usersData = await adminModel.getUsers({ page, limit, search })
            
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

    getAiSettings: async (req, res, next) => {
        try {
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }
            httpResponse(req, res, 200, responseMessage.SUCCESS, await aiConfigService.status())
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    // Checks a key and model without saving them
    testAiSettings: async (req, res, next) => {
        try {
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }
            const input = readAiBody(req.body)
            if (input.error) return httpResponse(req, res, 200, responseMessage.SUCCESS, { ok: false, message: input.error })
            httpResponse(req, res, 200, responseMessage.SUCCESS, await aiConfigService.test(input))
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    // Saves only after the same test passes
    saveAiSettings: async (req, res, next) => {
        try {
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }
            const input = readAiBody(req.body)
            if (input.error) return httpError(next, new Error(input.error), req, 422)
            const saved = await aiConfigService.save(input)
            if (!saved.ok) return httpError(next, new Error(saved.message), req, saved.status)
            httpResponse(req, res, 200, responseMessage.SUCCESS, await aiConfigService.status())
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    // Goes back to the key and model in the server's .env
    removeAiSettings: async (req, res, next) => {
        try {
            if (req.authenticatedUser.role !== 'admin') {
                return httpError(next, new Error('Forbidden: Admin access required'), req, 403)
            }
            await aiConfigService.remove()
            httpResponse(req, res, 200, responseMessage.SUCCESS, await aiConfigService.status())
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
