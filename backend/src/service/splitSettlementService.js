import pool from '../config/database.js'
import splitEventModel from '../model/splitEventModel.js'
import splitMemberModel from '../model/splitMemberModel.js'
import splitTransactionModel from '../model/splitTransactionModel.js'
import userModel from '../model/userModel.js'
import partyModel from '../model/partyModel.js'

const splitSettlementService = {
    /**
     * Calculates the live settlement for an event.
     * Only ACCEPTED members are counted in the share calculation (TRD 3.2).
     * Returns enriched settlements with user names.
     */
    calculateSettlement: async (eventId) => {
        const members = await splitMemberModel.findByEventId(eventId)

        // TRD: "equal split among all active (accepted) members"
        const acceptedMembers = members.filter((m) => m.status === 'accepted')

        if (acceptedMembers.length === 0) return { settlements: [], perMemberShare: 0, totalSpent: 0, memberBalances: [] }

        const transactions = await splitTransactionModel.findByEventId(eventId)

        const totalSpent = transactions.reduce((acc, tx) => acc + Number(tx.amount), 0)
        const memberCount = acceptedMembers.length
        const perMemberShare = totalSpent / memberCount

        // Build balance map: userId → (amount_paid - share)
        const balances = {}
        acceptedMembers.forEach((m) => {
            balances[m.user_id] = -perMemberShare
        })

        transactions.forEach((tx) => {
            if (balances[tx.paid_by] !== undefined) {
                balances[tx.paid_by] += Number(tx.amount)
            }
        })

        // Build user name map
        const nameMap = {}
        acceptedMembers.forEach((m) => {
            nameMap[m.user_id] = m.user_name || m.invite_email || m.user_id
        })

        const debtors = []
        const creditors = []

        for (const [userId, balance] of Object.entries(balances)) {
            if (balance < -0.01) debtors.push({ userId, amount: Math.abs(balance) })
            else if (balance > 0.01) creditors.push({ userId, amount: balance })
        }

        const settlements = []
        let i = 0,
            j = 0

        while (i < debtors.length && j < creditors.length) {
            const debtor = debtors[i]
            const creditor = creditors[j]
            const amount = Math.min(debtor.amount, creditor.amount)

            settlements.push({
                from: debtor.userId,
                fromName: nameMap[debtor.userId] || debtor.userId,
                to: creditor.userId,
                toName: nameMap[creditor.userId] || creditor.userId,
                amount: amount.toFixed(2)
            })

            debtor.amount -= amount
            creditor.amount -= amount

            if (debtor.amount < 0.01) i++
            if (creditor.amount < 0.01) j++
        }

        // Build per-member balance summary
        const memberBalances = acceptedMembers.map((m) => ({
            userId: m.user_id,
            name: nameMap[m.user_id],
            paid: transactions.filter((t) => t.paid_by === m.user_id).reduce((s, t) => s + Number(t.amount), 0),
            share: perMemberShare,
            balance: balances[m.user_id] || 0
        }))

        return { settlements, perMemberShare, totalSpent, memberBalances }
    },

    /**
     * Called when an event is completed.
     * Calculates final settlements and injects P2P debt entries into both users' party lists.
     */
    completeEvent: async (eventId) => {
        const { settlements } = await splitSettlementService.calculateSettlement(eventId)

        for (const settlement of settlements) {
            const amount = Number(settlement.amount)
            // From perspective of DEBTOR (settlement.from): they owe money → negative debt entry for creditor party
            // From perspective of CREDITOR (settlement.to): they are owed money → positive debt entry for debtor party
            await splitSettlementService.upsertPartyDebt(settlement.from, settlement.to, -amount) // debtor owes
            await splitSettlementService.upsertPartyDebt(settlement.to, settlement.from, amount) // creditor is owed
        }
    },

    /**
     * Creates or updates a party entry in userId's party list representing partyUserId.
     * amountOffset: negative = userId owes, positive = userId is owed.
     */
    upsertPartyDebt: async (userId, partyUserId, amountOffset) => {
        // Fetch the counterpart user to get their display name and email
        const counterpartUser = await userModel.findByPublicId(partyUserId)
        const counterpartName = counterpartUser
            ? `${counterpartUser.firstName} ${counterpartUser.lastName}`.trim()
            : 'Split Member'
        const counterpartEmail = counterpartUser ? counterpartUser.email : partyUserId

        // Fetch the owner user for their internal id (needed for party ownership)
        const ownerUser = await userModel.findByPublicId(userId)
        if (!ownerUser) return // Cannot inject without a valid user

        // Find if a BillSplit party already exists for this pair
        const [existingRows] = await pool.query(
            `SELECT id, publicId, netDebt FROM parties WHERE userId = ? AND email = ? AND relation = 'BillSplit' AND isDeleted = 0`,
            [ownerUser.id, counterpartEmail]
        )

        if (existingRows.length > 0) {
            const party = existingRows[0]
            await pool.query('UPDATE parties SET netDebt = netDebt + ?, updatedAt = ? WHERE id = ? AND isDeleted = 0', [
                amountOffset,
                new Date(),
                party.id
            ])
        } else {
            // Create a new party entry
            await partyModel.create(
                {
                    userId: ownerUser.id,
                    name: counterpartName,
                    relation: 'BillSplit',
                    email: counterpartEmail,
                    netDebt: amountOffset
                },
                pool
            )
        }
    }
}

export default splitSettlementService
