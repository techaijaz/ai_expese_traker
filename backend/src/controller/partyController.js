import httpResponse from '../util/httpResponse.js'
import httpError from '../util/httpError.js'
import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationPartyBody, validationUpdatePartyBody, validationIdParam } from '../service/validationService.js'
import logger from '../util/logger.js'

export default {
    /**
     * @openapi
     * /parties:
     *   post:
     *     tags:
     *       - Parties
     *     summary: Create a new party
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Party'
     *     responses:
     *       201:
     *         description: Party created successfully
     *       403:
     *         description: Plan limit reached
     *       422:
     *         description: Validation error
     */
    createParty: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationPartyBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const user = await databaseService.findUserById(userId)
            const plan = user?.plan === 'pro' || user?.role === 'admin' ? 'pro' : 'basic'
            const count = await databaseService.countParties(userId)
            const limit = plan === 'basic' ? 5 : 100

            if (count >= limit) {
                return httpError(next, new Error(`${plan.toUpperCase()} plan limit reached for parties (${limit}).`), req, 403)
            }

            const party = await databaseService.createParty({
                ...value,
                userId: userId
            })

            logger.audit('PARTY_CREATED', { userId: req.authenticatedUser.publicId, partyId: party.publicId, name: party.name })

            httpResponse(req, res, 201, 'Party created successfully', party)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /parties:
     *   get:
     *     tags:
     *       - Parties
     *     summary: Get all parties for current user
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Parties retrieved successfully
     */
    getAllParties: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const parties = await databaseService.getPartiesByUserId(userId)
            httpResponse(req, res, 200, 'Parties retrieved successfully', parties)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /parties/{id}:
     *   put:
     *     tags:
     *       - Parties
     *     summary: Update a party
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/PartyUpdate'
     *     responses:
     *       200:
     *         description: Party updated successfully
     *       404:
     *         description: Party not found
     *       422:
     *         description: Validation error
     */
    updateParty: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const { error, value } = validateJoiSchema(validationUpdatePartyBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const party = await databaseService.updateParty(req.params.id, userId, value)
            if (!party) return httpError(next, new Error('Party not found'), req, 404)

            logger.audit('PARTY_UPDATED', { userId: req.authenticatedUser.publicId, partyId: req.params.id, updatedFields: Object.keys(value) })

            httpResponse(req, res, 200, 'Party updated successfully', party)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /parties/{id}:
     *   delete:
     *     tags:
     *       - Parties
     *     summary: Delete a party
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: Party soft-deleted successfully
     *       404:
     *         description: Party not found
     *       422:
     *         description: Validation error
     */
    deleteParty: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const userId = req.authenticatedUser.id
            const party = await databaseService.deleteParty(req.params.id, userId)
            if (!party) return httpError(next, new Error('Party not found'), req, 404)

            logger.audit('PARTY_DELETED', { userId: req.authenticatedUser.publicId, partyId: req.params.id })

            httpResponse(req, res, 200, 'Party soft-deleted successfully', party)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
