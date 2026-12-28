import { Router } from 'express'
import partyController from '../controller/partyController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/').post(authentication, partyController.createParty).get(authentication, partyController.getAllParties)

router.route('/:id').patch(authentication, partyController.updateParty).delete(authentication, partyController.deleteParty)

router.route('/:id/statement').get(authentication, partyController.getStatement)

router.route('/:id/close').post(authentication, partyController.closeParty)

router.route('/:id/write-off').post(authentication, partyController.writeOff)

router.route('/:id/write-offs').get(authentication, partyController.getWriteOffs)

router.route('/:id/write-offs/:writeOffId').delete(authentication, partyController.undoWriteOff)

export default router
