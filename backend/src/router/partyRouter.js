import { Router } from 'express'
import partyController from '../controller/partyController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/').post(authentication, partyController.createParty).get(authentication, partyController.getAllParties)

router.route('/:id').patch(authentication, partyController.updateParty).delete(authentication, partyController.deleteParty)

export default router
