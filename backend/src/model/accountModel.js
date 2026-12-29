import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const accountModel = {
    create: async (accountData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...accountData, createdAt: now, updatedAt: now }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        const [result] = await connection.query(`INSERT INTO accounts (${columns.join(', ')}) VALUES (${placeholders})`, values)
        return { id: result.insertId, ...data }
    },

    findById: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT publicId, name, type, isCash, accountNumber, balance, creditLimit, creditCardType, investedAmount, currentAmount, statementDay, dueDay, lastBillAmount, lastBillDate, currency, isActive, isDefault, icon, lastSyncAt, createdAt, updatedAt FROM accounts WHERE publicId = ? AND userId = ? AND isDeleted = 0',
            [publicId, userId]
        )
        const account = rows[0]
        if (!account) return null
        return account
    },

    findByIdInternal: async (id, userId, connection = pool, includeDeleted = false) => {
        const [rows] = await connection.query(
            `SELECT id, publicId, name, type, isCash, accountNumber, balance, creditLimit, creditCardType, investedAmount, currentAmount, statementDay, dueDay, lastBillAmount, lastBillDate, currency, isActive, isDefault, isDeleted, icon, lastSyncAt, createdAt, updatedAt FROM accounts WHERE id = ? AND userId = ?${includeDeleted ? '' : ' AND isDeleted = 0'}`,
            [id, userId]
        )
        return rows[0] || null
    },

    findByPublicIdInternal: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, name, type, isCash, accountNumber, balance, creditLimit, creditCardType, investedAmount, currentAmount, statementDay, dueDay, lastBillAmount, lastBillDate, currency, isActive, isDefault, icon, lastSyncAt, createdAt, updatedAt FROM accounts WHERE publicId = ? AND userId = ? AND isDeleted = 0',
            [publicId, userId]
        )
        return rows[0] || null
    },

    findByUserId: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT a.publicId, a.name, a.type, a.isCash, a.accountNumber, a.balance, a.creditLimit,
                    a.creditCardType, a.investedAmount, a.currentAmount, a.statementDay, a.dueDay, a.lastBillAmount, a.lastBillDate,
                    a.currency, a.isActive, a.isDefault, a.icon, a.lastSyncAt, a.createdAt, a.updatedAt
             FROM accounts a
             LEFT JOIN (
                 SELECT acc_id, SUM(cnt) AS usageCount
                 FROM (
                     SELECT accountId AS acc_id, COUNT(*) AS cnt
                     FROM transactions
                     WHERE userId = ? AND isDeleted = 0
                     GROUP BY accountId
                     UNION ALL
                     SELECT targetAccountId AS acc_id, COUNT(*) AS cnt
                     FROM transactions
                     WHERE userId = ? AND isDeleted = 0 AND targetAccountId IS NOT NULL
                     GROUP BY targetAccountId
                 ) AS usage_parts
                 GROUP BY acc_id
             ) AS usage_stats ON usage_stats.acc_id = a.id
             WHERE a.userId = ? AND a.isDeleted = 0
             ORDER BY COALESCE(usage_stats.usageCount, 0) DESC, a.name ASC, a.createdAt DESC`,
            [userId, userId, userId]
        )
        return rows
    },

    update: async (publicId, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), publicId, userId]

        const [result] = await connection.query(`UPDATE accounts SET ${setClause} WHERE publicId = ? AND userId = ? AND isDeleted = 0`, values)
        if (result.affectedRows === 0) return null

        // Return the updated account
        return accountModel.findById(publicId, userId, connection)
    },

    updateInternal: async (id, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), id, userId]

        await connection.query(`UPDATE accounts SET ${setClause} WHERE id = ? AND userId = ? AND isDeleted = 0`, values)
        return true
    },

    delete: async (publicId, userId, connection = pool) => {
        const now = new Date()
        const [result] = await connection.query('UPDATE accounts SET isDeleted = 1, isDefault = 0, updatedAt = ? WHERE publicId = ? AND userId = ?', [
            now,
            publicId,
            userId
        ])
        return result.affectedRows > 0
    },

    deleteInternal: async (id, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE accounts SET isDeleted = 1, isDefault = 0, updatedAt = ? WHERE id = ? AND userId = ?', [now, id, userId])
        return true
    },

    countByType: async (userId, type, excludeId = null, connection = pool) => {
        let query = 'SELECT COUNT(*) as count FROM accounts WHERE userId = ? AND type = ? AND isDeleted = 0'
        const params = [userId, type]
        if (excludeId) {
            query += ' AND id != ?'
            params.push(excludeId)
        }
        const [rows] = await connection.query(query, params)
        return rows[0].count
    },

    countOtherThanCash: async (userId, connection = pool) => {
        const [rows] = await connection.query('SELECT COUNT(*) as count FROM accounts WHERE userId = ? AND type != \'CASH\' AND isDeleted = 0', [
            userId
        ])
        return rows[0].count
    },

    findByAccountNumber: async (userId, accountNumber, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT publicId, name, type, isCash, balance, investedAmount, currentAmount, currency, isActive, isDefault, icon, lastSyncAt, createdAt, updatedAt FROM accounts WHERE userId = ? AND accountNumber = ? AND isDeleted = 0',
            [userId, accountNumber]
        )
        const account = rows[0]
        if (!account) return null
        return account
    },

    unsetDefaultAccounts: async (userId, connection = pool) => {
        await connection.query('UPDATE accounts SET isDefault = 0 WHERE userId = ? AND isDeleted = 0', [userId])
    },

    /**
     * Adjust account balance by delta.
     *
     * INVESTMENT cash-flow rule (add/withdraw):
     * - balance, investedAmount, and currentAmount all move by the same delta
     * - each is floored at 0 (full exit with prior gain → invested clamps to 0, current→0)
     * Market mark-to-market: edit currentAmount only via account update (not this path).
     *
     * Pass { adjustInvested: false } when setting balance without a cash-flow
     * (e.g. account creation applying opening current/market value).
     */
    updateBalanceInternal: async (id, userId, amount, connection = pool, options = {}) => {
        const { adjustInvested = true } = options
        const now = new Date()
        const delta = Number(amount)

        const sql = adjustInvested
            ? `UPDATE accounts SET
                 balance = IF(type = 'INVESTMENT', GREATEST(0, balance + ?), balance + ?),
                 investedAmount = IF(type = 'INVESTMENT', GREATEST(0, investedAmount + ?), investedAmount),
                 currentAmount = IF(type = 'INVESTMENT', GREATEST(0, currentAmount + ?), currentAmount),
                 updatedAt = ?
               WHERE id = ? AND userId = ?`
            : `UPDATE accounts SET balance = balance + ?, updatedAt = ?
               WHERE id = ? AND userId = ?`

        const params = adjustInvested
            ? [delta, delta, delta, delta, now, id, userId]
            : [delta, now, id, userId]

        const [result] = await connection.query(sql, params)
        if (result.affectedRows === 0) throw new Error('Account not found or unauthorized')

        const [rows] = await connection.query(
            'SELECT balance, investedAmount, currentAmount, type FROM accounts WHERE id = ?',
            [id]
        )
        return rows[0]
    },

    updateBalance: async (publicId, userId, amount, connection = pool) => {
        const now = new Date()
        const [result] = await connection.query(
            'UPDATE accounts SET balance = balance + ?, updatedAt = ? WHERE publicId = ? AND userId = ? AND isDeleted = 0',
            [amount, now, publicId, userId]
        )
        if (result.affectedRows === 0) throw new Error('Account not found or unauthorized')

        // Return updated balance
        const [rows] = await connection.query('SELECT balance FROM accounts WHERE publicId = ?', [publicId])
        return rows[0].balance
    }
}

export default accountModel
