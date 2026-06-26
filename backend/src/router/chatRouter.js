import { Router } from 'express'
import chatController from '../controller/chatController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/').post(authentication, chatController.handleChat)

export default router
