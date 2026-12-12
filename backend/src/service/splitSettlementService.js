import pool from '../config/database.js'
import splitEventModel from '../model/splitEventModel.js'
import splitMemberModel from '../model/splitMemberModel.js'
import splitTransactionModel from '../model/splitTransactionModel.js'
import userModel from '../model/userModel.js'
import partyModel from '../model/partyModel.js'
import databaseService from './databaseService.js'

// Money is worked out in whole paise so shares and settlements add up exactly.
const toPaise = (n) => Math.round(Number(n) * 100)
const toRupees = (p) => p / 100
const byUserId = (a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0)

/**
 * Pure settlement maths for one event.
 * Only ACCEPTED members share the bill (TRD 3.2). When the total does not divide evenly,
 * the spare paise go to the event's creator first, then to the others in user-id order, so the
 * result is the same every time.
 * Every settlement is a whole number of paise and the balances always add up to zero.
 */
export const computeSettlement = (members, transactions, ownerId) => {
    const accepted = members.filter((m) => m.status === 'accepted')
    if (accepted.length === 0) return { settlements: [], perMemberShare: 0, totalSpent: 0, memberBalances: [] }

    const people = accepted.map((m) => ({ userId: m.user_id, name: m.user_name || m.invite_email || m.user_id })).sort(byUserId)
    const known = new Set(people.map((p) => p.userId))
    // Who gets the spare paise first: the creator (if they are in the split), then user-id order
    const rank = new Map([...people].sort((a, b) => (b.userId === ownerId) - (a.userId === ownerId) || byUserId(a, b)).map((p, i) => [p.userId, i]))

    // A spend by someone who is not an accepted member cannot be balanced, so it is left out
    const counted = transactions.filter((t) => known.has(t.paid_by))
    const totalP = counted.reduce((sum, t) => sum + toPaise(t.amount), 0)

    const base = Math.floor(totalP / people.length)
    const spare = totalP - base * people.length

    const nameOf = new Map(people.map((p) => [p.userId, p.name]))
    const paidP = new Map(people.map((p) => [p.userId, 0]))
    counted.forEach((t) => paidP.set(t.paid_by, paidP.get(t.paid_by) + toPaise(t.amount)))

    const rows = people.map((p) => {
        const shareP = base + (rank.get(p.userId) < spare ? 1 : 0)
        return { userId: p.userId, name: p.name, paidP: paidP.get(p.userId), shareP, balanceP: paidP.get(p.userId) - shareP }
    })

    const largestFirst = (a, b) => b.amount - a.amount || byUserId(a, b)
    const debtors = rows.filter((r) => r.balanceP < 0).map((r) => ({ userId: r.userId, amount: -r.balanceP })).sort(largestFirst)
    const creditors = rows.filter((r) => r.balanceP > 0).map((r) => ({ userId: r.userId, amount: r.balanceP })).sort(largestFirst)

    const settlements = []
    let i = 0
    let j = 0
    while (i < debtors.length && j < creditors.length) {
        const debtor = debtors[i]
        const creditor = creditors[j]
        const amount = Math.min(debtor.amount, creditor.amount)

        settlements.push({
            from: debtor.userId,
            fromName: nameOf.get(debtor.userId),
            to: creditor.userId,
            toName: nameOf.get(creditor.userId),
            amount: toRupees(amount).toFixed(2)
        })

        debtor.amount -= amount
        creditor.amount -= amount
        if (debtor.amount === 0) i++
        if (creditor.amount === 0) j++
    }

    return {
        settlements,
        perMemberShare: toRupees(Math.round(totalP / people.length)),
        totalSpent: toRupees(totalP),
        memberBalances: rows.map((r) => ({
            userId: r.userId,
            name: r.name,
            paid: toRupees(r.paidP),
            share: toRupees(r.shareP),
            balance: toRupees(r.balanceP)
        }))
    }
}

const splitSettlementService = {
    /** The live settlement for an event, with user names. */
    calculateSettlement: async (eventId, connection = pool) => {
        const members = await splitMemberModel.findByEventId(eventId, connection)
        const transactions = await splitTransactionModel.findByEventId(eventId, connection)
        // Read here, not passed in, so every caller (list, detail, chat, completion) splits the spare paise the same way
        const event = await splitEventModel.findById(eventId, connection)
        return computeSettlement(members, transactions, event?.created_by)
    },

    /**
     * Completes an event exactly once. The status change and every party debt are written in one
     * transaction, so a failure leaves the event active and no debt behind. Returns false when the
     * event was not active (already completed, or another request got there first).
     */
    completeEventOnce: (eventId, adminId) =>
        databaseService.runInTransaction(async (connection) => {
            // The very first statement locks everyone involved, in id order. It must be a locking read:
            // a plain read first would fix this transaction's snapshot, and a spend that commits while we
            // wait for the lock would then be missing from the settlement though its money has left.
            await connection.query(
                `SELECT u.id FROM split_members sm JOIN users u ON u.publicId = sm.user_id
                 WHERE sm.event_id = ? ORDER BY u.id FOR UPDATE`,
                [eventId]
            )

            const flipped = await splitEventModel.complete(eventId, adminId, connection)
            if (!flipped) return false

            await splitSettlementService.completeEvent(eventId, connection)
            return true
        }),

    /**
     * Calculates final settlements and injects P2P debt entries into both users' party lists.
     * Runs inside the caller's transaction; call completeEventOnce rather than this directly.
     */
    completeEvent: async (eventId, connection = pool) => {
        const { settlements } = await splitSettlementService.calculateSettlement(eventId, connection)

        for (const settlement of settlements) {
            const amount = Number(settlement.amount)
            await splitSettlementService.upsertPartyDebt(settlement.from, settlement.to, -amount, connection) // debtor owes
            await splitSettlementService.upsertPartyDebt(settlement.to, settlement.from, amount, connection) // creditor is owed
        }
    },

    /**
     * Creates or updates a party entry in userId's party list representing partyUserId.
     * amountOffset: negative = userId owes, positive = userId is owed.
     */
    upsertPartyDebt: async (userId, partyUserId, amountOffset, connection = pool) => {
        const counterpartUser = await userModel.findByPublicId(partyUserId)
        const counterpartName = counterpartUser ? `${counterpartUser.firstName} ${counterpartUser.lastName}`.trim() : 'Split Member'
        const counterpartEmail = counterpartUser ? counterpartUser.email : partyUserId

        const ownerUser = await userModel.findByPublicId(userId)
        if (!ownerUser) return // Cannot inject without a valid user

        const [existingRows] = await connection.query(
            `SELECT id FROM parties WHERE userId = ? AND email = ? AND relation = 'BillSplit' AND isDeleted = 0`,
            [ownerUser.id, counterpartEmail]
        )

        if (existingRows.length > 0) {
            await connection.query('UPDATE parties SET netDebt = netDebt + ?, updatedAt = ? WHERE id = ? AND isDeleted = 0', [
                amountOffset,
                new Date(),
                existingRows[0].id
            ])
        } else {
            await partyModel.create(
                {
                    userId: ownerUser.id,
                    name: counterpartName,
                    relation: 'BillSplit',
                    email: counterpartEmail,
                    netDebt: amountOffset
                },
                connection
            )
        }
    }
}

export default splitSettlementService
