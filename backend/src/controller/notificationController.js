import notificationModel from '../model/notificationModel.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import logger from '../util/logger.js'
import { validateJoiSchema, validationIdParam } from '../service/validationService.js'

export default {
    getNotifications: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const notifications = await notificationModel.findAll(userId)
            const unreadCount = await notificationModel.countUnread(userId)
            
            httpResponse(req, res, 200, 'Notifications retrieved', { notifications, unreadCount })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    markAsRead: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const { id: publicId } = req.params
            const userId = req.authenticatedUser.id

            await notificationModel.markAsRead(publicId, userId)
            
            httpResponse(req, res, 200, 'Notification marked as read', null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    markAllAsRead: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            await notificationModel.markAllAsRead(userId)
            
            httpResponse(req, res, 200, 'All notifications marked as read', null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    deleteNotification: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const { id: publicId } = req.params
            const userId = req.authenticatedUser.id

            await notificationModel.delete(publicId, userId)
            
            httpResponse(req, res, 200, 'Notification deleted', null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
