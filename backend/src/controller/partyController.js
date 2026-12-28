import httpResponse from '../util/httpResponse.js'
import httpError from '../util/httpError.js'
import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationPartyBody, validationUpdatePartyBody, validationIdParam, validationWriteOffBody, validationWriteOffParams, validationStatementQuery } from '../service/validationService.js'
import logger from '../util/logger.js'
import dayjs from 'dayjs'
import { renderStatementPdf } from '../util/partyStatementPdf.js'
import { statementCsv } from '../util/partyStatement.js'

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
            if (party.error === 'HAS_BALANCE') return httpError(next, new Error('Something is still owed either way. Close this person first, then it can be deleted.'), req, 409)

            logger.audit('PARTY_DELETED', { userId: req.authenticatedUser.publicId, partyId: req.params.id })

            httpResponse(req, res, 200, 'Party soft-deleted successfully', party)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    // Closes what is owed either way to zero, with no account moving
    writeOff: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)
            const { error, value } = validateJoiSchema(validationWriteOffBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const result = await databaseService.writeOffParty(userId, req.params.id, { ...value, date: dayjs(value.date).format('YYYY-MM-DD') })
            if (result.error === 'NOT_FOUND') return httpError(next, new Error('Party not found'), req, 404)
            if (result.error === 'NOTHING_OWED') return httpError(next, new Error('Nothing is owed either way, so there is nothing to settle'), req, 400)
            if (result.error === 'CHANGED') return httpError(next, new Error('The balance has changed. Open the person again and check it.'), req, 409)

            logger.audit('PARTY_WRITTEN_OFF', { userId: req.authenticatedUser.publicId, partyId: req.params.id, amount: result.amount })
            httpResponse(req, res, 200, 'Settled without money', { amount: result.amount })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    // A balance that will not be settled with money: the person is closed and leaves net worth
    closeParty: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)
            const { error, value } = validateJoiSchema(validationWriteOffBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const result = await databaseService.closeParty(req.authenticatedUser.id, req.params.id, { ...value, date: dayjs(value.date).format('YYYY-MM-DD') })
            if (result.error === 'NOT_FOUND') return httpError(next, new Error('Party not found'), req, 404)
            if (result.error === 'ALREADY_CLOSED') return httpError(next, new Error('This person is already closed'), req, 409)
            if (result.error === 'NOTHING_OWED') return httpError(next, new Error('Nothing is owed either way, so there is nothing to close'), req, 400)
            if (result.error === 'CHANGED') return httpError(next, new Error('The balance has changed. Open the person again and check it.'), req, 409)

            logger.audit('PARTY_CLOSED', { userId: req.authenticatedUser.publicId, partyId: req.params.id, amount: result.owed })
            httpResponse(req, res, 200, 'Person closed', result)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    // One person's statement as a PDF download
    getStatement: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)
            const { error, value } = validateJoiSchema(validationStatementQuery, req.query)
            if (error) return httpError(next, new Error(error), req, 422)

            const result = await databaseService.partyStatement(req.authenticatedUser.id, req.params.id, value)
            if (!result) return httpError(next, new Error('Party not found'), req, 404)

            const { party, statement } = result
            const name = party.name.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'person'
            if (value.format === 'csv') {
                logger.audit('PARTY_STATEMENT_DOWNLOADED', { userId: req.authenticatedUser.publicId, partyId: req.params.id, format: 'csv' })
                return res.status(200).set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="statement_${name}_${dayjs().format('YYYY-MM-DD')}.csv"`, 'Cache-Control': 'no-store' }).send(statementCsv(statement))
            }
            const closedNote = party.isNpa ? [`Closed${party.closedAt ? ` on ${party.closedAt}` : ''}${party.closedReason ? `: ${party.closedReason}` : ''}.`, 'Not counted in net worth.'].join(' ') : ''
            const pdf = await renderStatementPdf(statement, {
                name: party.name,
                tag: party.isNpa ? (Number(party.netDebt) < 0 ? 'Closed' : 'NPA') : '',
                period: value.from || value.to ? `${value.from || 'start'} to ${value.to || 'today'}` : 'All entries',
                generated: dayjs().format('YYYY-MM-DD'),
                from: value.from,
                to: value.to,
                closedNote
            })

            logger.audit('PARTY_STATEMENT_DOWNLOADED', { userId: req.authenticatedUser.publicId, partyId: req.params.id })
            const file = `statement_${name}_${dayjs().format('YYYY-MM-DD')}.pdf`
            res.status(200).set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${file}"`, 'Cache-Control': 'no-store' }).send(pdf)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    undoWriteOff: async (req, res, next) => {
        try {
            const { error } = validateJoiSchema(validationWriteOffParams, req.params)
            if (error) return httpError(next, new Error(error), req, 422)

            const result = await databaseService.undoWriteOff(req.authenticatedUser.id, req.params.id, req.params.writeOffId)
            if (!result) return httpError(next, new Error('Settlement not found'), req, 404)

            logger.audit('PARTY_WRITE_OFF_UNDONE', { userId: req.authenticatedUser.publicId, partyId: req.params.id, amount: result.amount })
            httpResponse(req, res, 200, 'Settlement undone', null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getWriteOffs: async (req, res, next) => {
        try {
            const { error } = validateJoiSchema(validationIdParam, req.params)
            if (error) return httpError(next, new Error(error), req, 422)

            const rows = await databaseService.getWriteOffs(req.authenticatedUser.id, req.params.id)
            if (!rows) return httpError(next, new Error('Party not found'), req, 404)
            httpResponse(req, res, 200, 'Settlements retrieved', rows)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
