import notificationModel from '../model/notificationModel.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import smsModel from '../model/smsModel.js'
import accountModel from '../model/accountModel.js'
import smsParserService from '../service/smsParserService.js'
import { validateJoiSchema, validationIdParam } from '../service/validationService.js'

// Read notifications are not kept longer than this
const KEEP_READ_DAYS = 30

const pendingSmsId = (notification) => {
    if (notification.type !== 'ACTION') return null
    try {
        return JSON.parse(notification.message).pendingSmsId ?? null
    } catch {
        return null
    }
}

// SMS notifications get the current state of their SMS: settled or not, and which account it belongs to.
const withSms = async (notifications, userId) => {
    const ids = notifications.map(pendingSmsId).filter(Boolean)
    if (!ids.length) return notifications

    const [records, accounts] = await Promise.all([smsModel.findByPublicIds(ids, userId), accountModel.findByUserId(userId)])
    const byId = new Map(records.map((sms) => [sms.publicId, smsParserService.describe(sms, accounts)]))
    return notifications.map((n) => (byId.has(pendingSmsId(n)) ? { ...n, sms: byId.get(pendingSmsId(n)) } : n))
}

export default {
    getNotifications: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            // tidying old rows is a favour: if it fails the person still gets the list
            await notificationModel.clearRead(userId, KEEP_READ_DAYS).catch(() => {})
            const notifications = await withSms(await notificationModel.findAll(userId), userId)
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

    clearRead: async (req, res, next) => {
        try {
            await notificationModel.clearRead(req.authenticatedUser.id)

            httpResponse(req, res, 200, 'Read notifications cleared', null)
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

            if (!(await notificationModel.delete(publicId, userId)) && (await notificationModel.exists(publicId, userId))) {
                return httpError(next, new Error('This SMS is still waiting. Add it to the account or ignore it first.'), req, 409)
            }

            httpResponse(req, res, 200, 'Notification deleted', null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
