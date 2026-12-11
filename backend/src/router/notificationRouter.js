import { Router } from 'express'
import notificationController from '../controller/notificationController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/')
    .get(authentication, notificationController.getNotifications)

router.route('/mark-all-read')
    .post(authentication, notificationController.markAllAsRead)

router.route('/read')
    .delete(authentication, notificationController.clearRead)

router.route('/:id')
    .patch(authentication, notificationController.markAsRead)
    .delete(authentication, notificationController.deleteNotification)

export default router
