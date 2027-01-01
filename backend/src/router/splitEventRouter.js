import { Router } from 'express'
import {
    createEvent,
    listEvents,
    getEventDetails,
    getSettlement,
    inviteMember,
    acceptInvite,
    rejectInvite,
    addSpend,
    editSpend,
    deleteSpend,
    updateEventStatus
} from '../controller/splitEventController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.use(authentication)

// Event CRUD
router.route('/').post(createEvent).get(listEvents)

// Static-looking routes MUST come before /:id
router.route('/invites/:id/accept').post(acceptInvite)

// Event-specific routes
router.route('/:id').get(getEventDetails)
router.route('/:id/accept').post(acceptInvite) // alias: accept invite by eventId
router.route('/:id/reject').post(rejectInvite)
router.route('/:id/status').put(updateEventStatus)
router.route('/:id/invite').post(inviteMember)
router.route('/:id/transactions').post(addSpend)
router.route('/:id/transactions/:spendId').patch(editSpend).delete(deleteSpend)
router.route('/:id/settlement').get(getSettlement)

export default router
