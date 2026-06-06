import splitEventModel from '../model/splitEventModel.js'
import splitMemberModel from '../model/splitMemberModel.js'
import splitTransactionModel from '../model/splitTransactionModel.js'
import userModel from '../model/userModel.js'
import databaseService from '../service/databaseService.js'
import splitSettlementService from '../service/splitSettlementService.js'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const assertEventAccess = async (eventId, userId) => {
    const event = await splitEventModel.findById(eventId)
    if (!event) return { error: 'Event not found', status: 404 }

    const members = await splitMemberModel.findByEventId(eventId)
    const isMember = event.admin === userId || members.some((m) => m.user_id === userId)
    if (!isMember) return { error: 'Not authorized to view this event', status: 403 }

    return { event, members }
}

// ─── Controllers ─────────────────────────────────────────────────────────────

export const createEvent = async (req, res, next) => {
    try {
        const { name } = req.body
        const userId = req.authenticatedUser.publicId

        if (!name || !name.trim()) {
            return res.status(400).json({ status: 'fail', message: 'Event name is required' })
        }

        const event = await splitEventModel.create({
            name: name.trim(),
            created_by: userId,
            admin: userId,
            status: 'active'
        })

        // Admin is automatically an accepted member
        await splitMemberModel.addMember({
            event_id: event.publicId,
            user_id: userId,
            status: 'accepted'
        })

        res.status(201).json({ status: 'success', data: event })
    } catch (error) {
        next(error)
    }
}

export const listEvents = async (req, res, next) => {
    try {
        const userId = req.authenticatedUser.publicId
        const events = await splitEventModel.findByUserId(userId)
        res.status(200).json({ status: 'success', data: events })
    } catch (error) {
        next(error)
    }
}

export const getEventDetails = async (req, res, next) => {
    try {
        const { id } = req.params
        const userId = req.authenticatedUser.publicId

        const { event, members, error, status } = await assertEventAccess(id, userId)
        if (error) return res.status(status).json({ status: 'fail', message: error })

        const transactions = await splitTransactionModel.findByEventId(id)
        const settlementData = await splitSettlementService.calculateSettlement(id)

        res.status(200).json({
            status: 'success',
            data: { event, members, transactions, settlement: settlementData.settlements, settlementSummary: settlementData }
        })
    } catch (error) {
        next(error)
    }
}

export const getSettlement = async (req, res, next) => {
    try {
        const { id } = req.params
        const userId = req.authenticatedUser.publicId

        const { error, status } = await assertEventAccess(id, userId)
        if (error) return res.status(status).json({ status: 'fail', message: error })

        const settlementData = await splitSettlementService.calculateSettlement(id)
        res.status(200).json({ status: 'success', data: settlementData })
    } catch (error) {
        next(error)
    }
}

export const inviteMember = async (req, res, next) => {
    try {
        const { id } = req.params
        const { email } = req.body
        const adminId = req.authenticatedUser.publicId

        if (!email) {
            return res.status(400).json({ status: 'fail', message: 'Email is required' })
        }

        const event = await splitEventModel.findById(id)
        if (!event) return res.status(404).json({ status: 'fail', message: 'Event not found' })
        if (event.admin !== adminId) return res.status(403).json({ status: 'fail', message: 'Only admin can invite members' })
        if (event.status === 'completed') return res.status(400).json({ status: 'fail', message: 'Cannot invite to a completed event' })

        // Validate user is a registered AIEXPENSER member
        const invitedUser = await userModel.findByEmail(email)
        if (!invitedUser) {
            return res.status(400).json({ status: 'fail', message: 'Invited user must be a registered AIEXPENSER member' })
        }

        // Cannot invite yourself
        if (invitedUser.publicId === adminId) {
            return res.status(400).json({ status: 'fail', message: 'You are already a member of this event' })
        }

        // Check if already invited or a member
        const existingMember = await splitMemberModel.findByUserIdAndEventId(invitedUser.publicId, id)
        if (existingMember) {
            return res.status(400).json({ status: 'fail', message: 'User is already a member or has been invited' })
        }

        await splitMemberModel.addMember({
            event_id: id,
            user_id: invitedUser.publicId,
            invite_email: email,
            status: 'pending'
        })

        // TODO: Trigger email notification service here

        res.status(200).json({ status: 'success', message: 'Invite sent successfully' })
    } catch (error) {
        next(error)
    }
}

export const acceptInvite = async (req, res, next) => {
    try {
        const { id } = req.params // event id
        const userId = req.authenticatedUser.publicId

        const member = await splitMemberModel.findByUserIdAndEventId(userId, id)
        if (!member) {
            return res.status(404).json({ status: 'fail', message: 'Invite not found' })
        }
        if (member.status === 'accepted') {
            return res.status(400).json({ status: 'fail', message: 'Invite already accepted' })
        }

        await splitMemberModel.updateStatus(member.id, 'accepted')
        res.status(200).json({ status: 'success', message: 'Invite accepted! You are now a member of this event.' })
    } catch (error) {
        next(error)
    }
}

export const addSpend = async (req, res, next) => {
    try {
        const { id } = req.params // event id
        const userId = req.authenticatedUser.publicId
        // databaseService.createTransaction expects internal integer userId (same as transactionController)
        const internalUserId = req.authenticatedUser.id
        const { amount, description, categoryId, accountId, date } = req.body

        // Validate required fields
        if (!amount || !description || !accountId) {
            return res.status(400).json({ status: 'fail', message: 'Amount, description, and account are required' })
        }
        if (isNaN(Number(amount)) || Number(amount) <= 0) {
            return res.status(400).json({ status: 'fail', message: 'Amount must be a positive number' })
        }

        const event = await splitEventModel.findById(id)
        if (!event) return res.status(404).json({ status: 'fail', message: 'Event not found' })
        if (event.status === 'completed') {
            return res.status(400).json({ status: 'fail', message: 'Cannot add transactions to a completed event' })
        }

        // Must be an accepted member or admin
        const member = await splitMemberModel.findByUserIdAndEventId(userId, id)
        const isAdmin = event.admin === userId
        if (!isAdmin && (!member || member.status !== 'accepted')) {
            return res.status(403).json({ status: 'fail', message: 'Must be an active member to add spend' })
        }

        // Create main ledger transaction via databaseService (handles balance update + budget sync)
        // Use internal integer userId — same pattern as transactionController.addTransaction
        const { transaction: mainTxn } = await databaseService.createTransaction({
            userId: internalUserId,
            title: description,
            amount: Number(amount),
            type: 'expense',
            date: date || new Date().toISOString().split('T')[0],
            categoryId: categoryId || null,
            accountId,
            notes: `Bill Split: ${event.name}`
        })

        // Create split_transaction link record
        await splitTransactionModel.create({
            event_id: id,
            transaction_id: mainTxn.publicId,
            paid_by: userId
        })

        res.status(201).json({ status: 'success', message: 'Spend added successfully', data: mainTxn })
    } catch (error) {
        // Surface known errors (insufficient balance, account not found etc.)
        if (error.message === 'Insufficient balance' || error.message === 'Account not found') {
            return res.status(400).json({ status: 'fail', message: error.message })
        }
        next(error)
    }
}

export const updateEventStatus = async (req, res, next) => {
    try {
        const { id } = req.params
        const { status } = req.body
        const adminId = req.authenticatedUser.publicId

        const allowedStatuses = ['completed', 'active']
        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({ status: 'fail', message: `Status must be one of: ${allowedStatuses.join(', ')}` })
        }

        const event = await splitEventModel.findById(id)
        if (!event) return res.status(404).json({ status: 'fail', message: 'Event not found' })
        if (event.admin !== adminId) return res.status(403).json({ status: 'fail', message: 'Only admin can update status' })

        // Prevent illogical transitions
        if (event.status === status) {
            return res.status(400).json({ status: 'fail', message: `Event is already ${status}` })
        }

        await splitEventModel.updateStatus(id, adminId, status)

        // When completing, inject P2P debt records into main ledger
        if (status === 'completed') {
            await splitSettlementService.completeEvent(id)
        }

        res.status(200).json({ status: 'success', message: `Event marked as ${status}` })
    } catch (error) {
        next(error)
    }
}
