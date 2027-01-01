import splitEventModel from '../model/splitEventModel.js'
import splitMemberModel from '../model/splitMemberModel.js'
import splitTransactionModel from '../model/splitTransactionModel.js'
import userModel from '../model/userModel.js'
import databaseService from '../service/databaseService.js'
import splitSettlementService from '../service/splitSettlementService.js'
import { eventFor, publicMembers, spendsFor } from '../service/splitAccess.js'
import { validateJoiSchema, validationSplitEventBody, validationSplitInviteBody, validationSplitSpendBody, validationSplitSpendEditBody, validationSplitSpendParams } from '../service/validationService.js'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc.js'

dayjs.extend(utc)

// ─── Helpers ─────────────────────────────────────────────────────────────────

const COMPLETED_EVENT_MESSAGE = 'Cannot add transactions to a completed event'

// A failed check answers in the same shape as before
const fail = (res, status, message) => res.status(status).json({ status: 'fail', message })

// ─── Controllers ─────────────────────────────────────────────────────────────

export const createEvent = async (req, res, next) => {
    try {
        const userId = req.authenticatedUser.publicId
        const { error, value } = validateJoiSchema(validationSplitEventBody, req.body)
        if (error) return fail(res, 422, 'Give the event a name of up to 255 characters')

        // The event and its admin row go in together: an event with nobody in it is never left behind
        const event = await databaseService.runInTransaction(async (connection) => {
            const created = await splitEventModel.create({ name: value.name, created_by: userId, admin: userId, status: 'active' }, connection)
            // Admin is automatically an accepted member
            await splitMemberModel.addMember({ event_id: created.publicId, user_id: userId, status: 'accepted' }, connection)
            return created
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

        // Same computeSettlement as the detail page, so list and detail agree to the paisa.
        // ponytail: 3 queries per accepted event; batch by event ids if lists get long.
        const data = await Promise.all(
            events.map(async (event) => {
                const myStatus = event.my_status || 'accepted' // admin always has an accepted row
                if (myStatus !== 'accepted') return { ...event, my_status: myStatus, total_spent: null, my_balance: null }
                const settlement = await splitSettlementService.calculateSettlement(event.publicId)
                const mine = settlement.memberBalances.find((b) => b.userId === userId)
                return { ...event, my_status: myStatus, total_spent: settlement.totalSpent, my_balance: mine ? mine.balance : 0 }
            })
        )

        // Only open events: a completed event's debts already moved to parties, counting them again would double it.
        let owedPaise = 0
        let owePaise = 0
        let open = 0
        for (const event of data) {
            if (event.status !== 'active' || event.my_status !== 'accepted') continue
            open += 1
            const paise = Math.round(event.my_balance * 100)
            if (paise > 0) owedPaise += paise
            else owePaise -= paise
        }

        res.status(200).json({
            status: 'success',
            data,
            summary: { owed_to_me: owedPaise / 100, i_owe: owePaise / 100, open_events: open }
        })
    } catch (error) {
        next(error)
    }
}

export const getEventDetails = async (req, res, next) => {
    try {
        const { id } = req.params
        const userId = req.authenticatedUser.publicId

        const access = await eventFor(id, userId)
        if (access.error) return fail(res, access.status, access.error)
        const { event, members, mine, isAdmin } = access

        // Invited, not answered: the event and their own invite, so they can accept or decline. No money.
        if (access.status === 'pending') {
            return res.status(200).json({ status: 'success', data: { event, members: publicMembers([mine], false), transactions: [], settlement: [], settlementSummary: null } })
        }

        const transactions = await splitTransactionModel.findByEventId(id)
        const settlementData = await splitSettlementService.calculateSettlement(id)

        res.status(200).json({
            status: 'success',
            data: { event, members: publicMembers(members, isAdmin), transactions: spendsFor(userId, transactions), settlement: settlementData.settlements, settlementSummary: settlementData }
        })
    } catch (error) {
        next(error)
    }
}

export const getSettlement = async (req, res, next) => {
    try {
        const { id } = req.params
        const userId = req.authenticatedUser.publicId

        const access = await eventFor(id, userId)
        if (access.error) return fail(res, access.status, access.error)
        if (access.status !== 'accepted') return fail(res, 403, 'Accept the invite to see the settlement')

        const settlementData = await splitSettlementService.calculateSettlement(id)
        res.status(200).json({ status: 'success', data: settlementData })
    } catch (error) {
        next(error)
    }
}

export const inviteMember = async (req, res, next) => {
    try {
        const { id } = req.params
        const adminId = req.authenticatedUser.publicId
        const { error: bodyError, value: invite } = validateJoiSchema(validationSplitInviteBody, req.body)
        if (bodyError) return fail(res, 422, 'Enter a valid email address')
        const email = invite.email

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
        // Two invites sent at once: the unique (event, user) key lets only one through
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ status: 'fail', message: 'User is already a member or has been invited' })
        }
        next(error)
    }
}

// Answering an invite is only possible while the event is still open and the invite is pending.
// A completed event has already been settled, so its members must not change.
const answerInvite = (newStatus, doneMessage) => async (req, res, next) => {
    try {
        const { id } = req.params // event id
        const userId = req.authenticatedUser.publicId

        const event = await splitEventModel.findById(id)
        if (!event) return res.status(404).json({ status: 'fail', message: 'Event not found' })

        const member = await splitMemberModel.findByUserIdAndEventId(userId, id)
        if (!member) {
            return res.status(404).json({ status: 'fail', message: 'Invite not found' })
        }
        if (event.status === 'completed') {
            return res.status(400).json({ status: 'fail', message: 'This event is completed, so the invite can no longer be answered' })
        }
        if (member.status !== 'pending') {
            return res.status(400).json({ status: 'fail', message: `Invite already ${member.status}` })
        }

        // Conditional in the database too: the event may have been completed since the check above
        const changed = await splitMemberModel.answerInvite(member.id, newStatus)
        if (!changed) {
            return res.status(400).json({ status: 'fail', message: 'This invite can no longer be answered' })
        }
        res.status(200).json({ status: 'success', message: doneMessage })
    } catch (error) {
        next(error)
    }
}

export const acceptInvite = answerInvite('accepted', 'Invite accepted! You are now a member of this event.')
export const rejectInvite = answerInvite('rejected', 'Invite declined.')

export const addSpend = async (req, res, next) => {
    try {
        const { id } = req.params // event id
        const userId = req.authenticatedUser.publicId
        // databaseService.createTransaction expects internal integer userId (same as transactionController)
        const internalUserId = req.authenticatedUser.id
        const { error: bodyError, value } = validateJoiSchema(validationSplitSpendBody, req.body)
        if (bodyError) return fail(res, 422, 'Some details are not valid. Check the amount (up to two decimals), the description and the account.')
        const { amount, description, categoryId, accountId, date } = value

        const event = await splitEventModel.findById(id)
        if (!event) return res.status(404).json({ status: 'fail', message: 'Event not found' })
        if (event.status === 'completed') {
            return res.status(400).json({ status: 'fail', message: COMPLETED_EVENT_MESSAGE })
        }

        // Must be an accepted member or admin
        const member = await splitMemberModel.findByUserIdAndEventId(userId, id)
        const isAdmin = event.admin === userId
        if (!isAdmin && (!member || member.status !== 'accepted')) {
            return res.status(403).json({ status: 'fail', message: 'Must be an active member to add spend' })
        }

        // The expense and its link to the event are written together: either both exist or neither does.
        // The event row is locked, so the event cannot be completed between the check and the write.
        const mainTxn = await databaseService.inUserTransaction(internalUserId, async (connection) => {
            const status = await splitEventModel.lockStatus(id, connection)
            if (status !== 'active') throw new Error(COMPLETED_EVENT_MESSAGE)

            // Use internal integer userId — same pattern as transactionController.addTransaction
            const { transaction } = await databaseService.createTransaction(
                {
                    userId: internalUserId,
                    title: description,
                    amount: Number(amount),
                    type: 'expense',
                    // a day or a moment from the client, as on the Transactions page; nothing sent means now (not the UTC day)
                    date: date ? dayjs(date).utc().toDate() : new Date(),
                    categoryId: categoryId || null,
                    accountId,
                    notes: `Bill Split: ${event.name}`
                },
                connection
            )

            await splitTransactionModel.create({ event_id: id, transaction_id: transaction.publicId, paid_by: userId }, connection)
            return transaction
        })

        const { publicId: txnId, title, amount: paid, type, date: paidOn, notes } = mainTxn
        res.status(201).json({ status: 'success', message: 'Spend added successfully', data: { publicId: txnId, title, amount: paid, type, date: paidOn, notes } })
    } catch (error) {
        // Surface known errors (insufficient balance, account not found etc.)
        // `clientStatus` marks a refusal the user should read: an investment or inactive account, a bad amount
        if (error.clientStatus || ['Insufficient balance', 'Account not found', COMPLETED_EVENT_MESSAGE].includes(error.message)) {
            return res.status(error.clientStatus || 400).json({ status: 'fail', message: error.message })
        }
        next(error)
    }
}

// Changing or removing a spend. Same order as adding one (the payer's user row, then the event row), so it cannot deadlock
// with Complete, which locks the members' user rows and then writes the event. Only the person who paid, and only while the event is open.
const changeSpend = (act) => async (req, res, next) => {
    try {
        const { error: paramError } = validateJoiSchema(validationSplitSpendParams, req.params)
        if (paramError) return fail(res, 422, 'That spend is not valid')
        const { id, spendId } = req.params
        const userId = req.authenticatedUser.publicId
        const internalUserId = req.authenticatedUser.id
        const body = act.body ? validateJoiSchema(validationSplitSpendEditBody, req.body) : {}
        if (body.error) return fail(res, 422, 'Change at least one thing, and check the amount (up to two decimals), the description and the account.')

        await databaseService.inUserTransaction(internalUserId, async (connection) => {
            const status = await splitEventModel.lockStatus(id, connection)
            if (!status) throw Object.assign(new Error('Event not found'), { clientStatus: 404 })
            if (status !== 'active') throw Object.assign(new Error('This event is completed, so its spends can no longer be changed'), { clientStatus: 400 })
            const spend = await splitTransactionModel.findSpend(id, spendId, connection)
            if (!spend) throw Object.assign(new Error('That spend is not in this event, or it was already removed'), { clientStatus: 404 })
            if (spend.paid_by !== userId) throw Object.assign(new Error('Only the person who paid can change this spend'), { clientStatus: 403 })
            await act.run(spend, body.value, internalUserId, connection)
        })
        res.status(200).json({ status: 'success', message: act.done })
    } catch (error) {
        if (error.clientStatus) return fail(res, error.clientStatus, error.message)
        next(error)
    }
}

export const editSpend = changeSpend({
    body: true,
    done: 'Spend updated',
    run: async (spend, value, internalUserId, connection) => {
        const { description, date, categoryId, ...rest } = value
        // only what was sent; the entry's type, notes and person are never part of it
        const payload = { ...rest }
        if (description !== undefined) payload.title = description
        if (categoryId !== undefined) payload.categoryId = categoryId || null
        if (date !== undefined) payload.date = dayjs(date).utc().toDate()
        await databaseService.updateTransaction(spend.transaction_id, internalUserId, payload, connection)
    }
})

export const deleteSpend = changeSpend({
    done: 'Spend removed',
    run: (spend, _value, internalUserId, connection) => databaseService.deleteTransaction(spend.transaction_id, internalUserId, connection, { splitSpend: true })
})

export const updateEventStatus = async (req, res, next) => {
    try {
        const { id } = req.params
        const { status } = req.body
        const adminId = req.authenticatedUser.publicId

        // Completing writes debts into the members' books, and nothing takes them back out,
        // so a completed event stays completed.
        if (status === 'active') {
            return res.status(400).json({ status: 'fail', message: 'A completed event cannot be reopened' })
        }
        if (status !== 'completed') {
            return res.status(400).json({ status: 'fail', message: 'Status must be: completed' })
        }

        const event = await splitEventModel.findById(id)
        if (!event) return res.status(404).json({ status: 'fail', message: 'Event not found' })
        if (event.admin !== adminId) return res.status(403).json({ status: 'fail', message: 'Only admin can update status' })

        // Status change and P2P debt records go in together; false means it was not active any more
        const done = await splitSettlementService.completeEventOnce(id, adminId)
        if (!done) {
            return res.status(400).json({ status: 'fail', message: 'Event is already completed' })
        }

        res.status(200).json({ status: 'success', message: 'Event marked as completed' })
    } catch (error) {
        next(error)
    }
}
