import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

/**
 * Match title/notes and amount (supports "1500", "1,500", "1500.50").
 * Mutates query/params in place.
 */
const applySearchFilter = (search, queryRef) => {
    if (!search) return
    const raw = String(search).trim()
    if (!raw) return

    const cleaned = raw.replace(/,/g, '')
    let clause = '(t.title LIKE ? OR t.notes LIKE ? OR CAST(t.amount AS CHAR) LIKE ?'
    queryRef.params.push(`%${raw}%`, `%${raw}%`, `%${cleaned}%`)

    if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
        clause += ' OR t.amount = ?'
        queryRef.params.push(Number(cleaned))
    }
    clause += ')'
    queryRef.query += ` AND ${clause}`
}

// A category picks up its subcategories' entries too, as its budget counts them
const CATEGORY_AND_SUBS = ' AND (c.publicId = ? OR c.parentId = (SELECT id FROM categories WHERE publicId = ?))'

// Buying an asset swaps money for something owned, so it is not spending. The asset points at its purchase.
const NOT_ASSET_PURCHASE = 'NOT EXISTS (SELECT 1 FROM assets ast WHERE ast.transactionId = t.id)'

const transactionModel = {
    create: async (transactionData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...transactionData, createdAt: now, updatedAt: now }

        // Filter out undefined values and handle JSON fields
        const cleanedData = {}
        for (const [key, value] of Object.entries(data)) {
            if (value !== undefined) {
                if (key === 'tags' && value !== null) {
                    cleanedData[key] = typeof value === 'string' ? value : JSON.stringify(value)
                } else {
                    cleanedData[key] = value
                }
            }
        }

        const columns = Object.keys(cleanedData)
        const values = Object.values(cleanedData)
        const placeholders = columns.map(() => '?').join(', ')

        const [result] = await connection.query(`INSERT INTO transactions (${columns.join(', ')}) VALUES (${placeholders})`, values)
        const id = result.insertId
        return { ...cleanedData, id }
    },

    findByTitle: async (userId, accountPublicId, title, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT 
                t.publicId, t.title, t.amount, t.type, t.debtType, t.date, t.notes, t.tags,
                t.balanceSnapshot, t.targetBalanceSnapshot, t.createdAt, t.updatedAt
            FROM transactions t
            JOIN accounts a ON t.accountId = a.id
            WHERE t.userId = ? AND a.publicId = ? AND t.title = ? AND t.isDeleted = 0`,
            [userId, accountPublicId, title]
        )
        return rows[0] || null
    },

    /** Every live entry that touches an account, in the order they were made. */
    findByAccountInternal: async (accountId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT id, type, debtType, amount, accountId, targetAccountId FROM transactions
             WHERE userId = ? AND isDeleted = 0 AND (accountId = ? OR targetAccountId = ?) ORDER BY id`,
            [userId, accountId, accountId]
        )
        return rows
    },

    findByTitleInternal: async (userId, accountId, title, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT 
                id, publicId, title, amount, type, debtType, date, notes, tags, 
                categoryId, accountId, targetAccountId, partyId, recurringId,
                createdAt, updatedAt
            FROM transactions 
            WHERE userId = ? AND accountId = ? AND title = ? AND isDeleted = 0`,
            [userId, accountId, title]
        )
        return rows[0] || null
    },

    findByPublicIdInternal: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query('SELECT id FROM transactions WHERE publicId = ? AND userId = ? AND isDeleted = 0', [publicId, userId])
        return rows[0] || null
    },

    findByIdInternal: async (id, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT 
                id, publicId, title, amount, type, debtType, date, notes, tags,
                categoryId, accountId, targetAccountId, partyId, recurringId,
                balanceSnapshot, targetBalanceSnapshot, createdAt, updatedAt
            FROM transactions 
            WHERE id = ? AND userId = ? AND isDeleted = 0`,
            [id, userId]
        )
        return rows[0] || null
    },

    findById: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT 
                t.publicId, t.title, t.amount, t.type, t.debtType, t.date, t.notes, t.tags,
                t.pendingStatus, t.balanceSnapshot, t.targetBalanceSnapshot, t.createdAt, t.updatedAt,
                c.publicId as cat_publicId, c.name as cat_name, c.icon as cat_icon,
                a.publicId as acc_publicId, a.name as acc_name, a.type as acc_type,
                ta.publicId as target_acc_publicId, ta.name as target_acc_name,
                (COALESCE(a.isDeleted, 0) OR COALESCE(ta.isDeleted, 0)) as acc_gone,
                p.publicId as party_publicId, p.name as party_name
            FROM transactions t
            LEFT JOIN categories c ON t.categoryId = c.id
            LEFT JOIN accounts a ON t.accountId = a.id
            LEFT JOIN accounts ta ON t.targetAccountId = ta.id
            LEFT JOIN parties p ON t.partyId = p.id
            WHERE t.publicId = ? AND t.userId = ? AND t.isDeleted = 0`,
            [publicId, userId]
        )
        const row = rows[0]
        if (!row) return null

        return {
            id: row.publicId,
            publicId: row.publicId,
            title: row.title,
            amount: row.amount,
            type: row.type,
            debtType: row.debtType,
            date: row.date,
            notes: row.notes,
            tags: typeof row.tags === 'string' && row.tags.startsWith('[') ? JSON.parse(row.tags) : [],
            pendingStatus: Number(row.pendingStatus) === 1 ? 1 : 0,
            balanceSnapshot: row.balanceSnapshot,
            targetBalanceSnapshot: row.targetBalanceSnapshot,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            categoryId: row.cat_publicId
                ? {
                      publicId: row.cat_publicId,
                      name: row.cat_name,
                      icon: row.cat_icon
                  }
                : null,
            accountId: row.acc_publicId
                ? {
                      publicId: row.acc_publicId,
                      name: row.acc_name,
                      type: row.acc_type
                  }
                : null,
            // An entry of a deleted account is frozen: it is shown as it was and cannot be changed
            accountDeleted: Boolean(Number(row.acc_gone)),
            targetAccountId: row.target_acc_publicId
                ? {
                      publicId: row.target_acc_publicId,
                      name: row.target_acc_name
                  }
                : null,
            partyId: row.party_publicId
                ? {
                      publicId: row.party_publicId,
                      name: row.party_name
                  }
                : null
        }
    },

    /** What moved one person's balance: their live debt and repayment entries, oldest first. */
    findPartyEntries: async (userId, partyId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT title, notes, type, debtType, amount, DATE_FORMAT(date, "%Y-%m-%d") AS day, createdAt
             FROM transactions
             WHERE userId = ? AND partyId = ? AND isDeleted = 0 AND amount > 0 AND type IN ('debt', 'repayment')
             ORDER BY date, createdAt`,
            [userId, partyId]
        )
        return rows
    },

    findAll: async (userId, filters = {}, connection = pool) => {
        const { search, dateFrom, dateTo, categoryId, accountId, type, partyId, limit, page, id } = filters
        let query = `
            SELECT 
                t.publicId, t.title, t.amount, t.type, t.debtType, t.date, t.notes, t.tags,
                t.pendingStatus, t.balanceSnapshot, t.targetBalanceSnapshot, t.createdAt, t.updatedAt,
                c.publicId as cat_publicId, c.name as cat_name, c.icon as cat_icon,
                a.publicId as acc_publicId, a.name as acc_name, a.type as acc_type,
                ta.publicId as target_acc_publicId, ta.name as target_acc_name,
                (COALESCE(a.isDeleted, 0) OR COALESCE(ta.isDeleted, 0)) as acc_gone,
                p.publicId as party_publicId, p.name as party_name
            FROM transactions t
            LEFT JOIN categories c ON t.categoryId = c.id
            LEFT JOIN accounts a ON t.accountId = a.id
            LEFT JOIN accounts ta ON t.targetAccountId = ta.id
            LEFT JOIN parties p ON t.partyId = p.id
            WHERE t.userId = ? AND t.isDeleted = 0 AND t.amount > 0
        `
        const params = [userId]

        if (id) {
            query += ' AND t.publicId = ?'
            params.push(id)
        }
        if (search) {
            const q = { query, params }
            applySearchFilter(search, q)
            query = q.query
        }
        if (dateFrom) {
            query += ' AND t.date >= ?'
            params.push(dateFrom)
        }
        if (dateTo) {
            query += ' AND t.date <= ?'
            params.push(dateTo)
        }
        if (categoryId && categoryId !== 'all') {
            query += CATEGORY_AND_SUBS
            params.push(categoryId, categoryId)
        }
        if (accountId && accountId !== 'all') {
            query += ' AND (a.publicId = ? OR ta.publicId = ?)'
            params.push(accountId, accountId)
        }
        if (type && type !== 'all') {
            query += ' AND t.type = ?'
            params.push(type)
        }
        if (partyId && partyId !== 'all') {
            query += ' AND p.publicId = ?'
            params.push(partyId)
        }

        query += ' ORDER BY t.date DESC, t.createdAt DESC'

        if (limit) {
            const pageNum = page || 1
            const offset = (pageNum - 1) * limit
            query += ' LIMIT ? OFFSET ?'
            params.push(Number(limit), Number(offset))
        }

        const [rows] = await connection.query(query, params)

        // Map flat rows to nested objects
        return rows.map((row) => ({
            id: row.publicId,
            publicId: row.publicId,
            title: row.title,
            amount: row.amount,
            type: row.type,
            debtType: row.debtType,
            date: row.date,
            notes: row.notes,
            tags: typeof row.tags === 'string' && row.tags.startsWith('[') ? JSON.parse(row.tags) : [],
            pendingStatus: Number(row.pendingStatus) === 1 ? 1 : 0,
            balanceSnapshot: row.balanceSnapshot,
            targetBalanceSnapshot: row.targetBalanceSnapshot,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            categoryId: row.cat_publicId
                ? {
                      publicId: row.cat_publicId,
                      name: row.cat_name,
                      icon: row.cat_icon
                  }
                : null,
            accountId: row.acc_publicId
                ? {
                      publicId: row.acc_publicId,
                      name: row.acc_name,
                      type: row.acc_type
                  }
                : null,
            // An entry of a deleted account is frozen: it is shown as it was and cannot be changed
            accountDeleted: Boolean(Number(row.acc_gone)),
            targetAccountId: row.target_acc_publicId
                ? {
                      publicId: row.target_acc_publicId,
                      name: row.target_acc_name
                  }
                : null,
            partyId: row.party_publicId
                ? {
                      publicId: row.party_publicId,
                      name: row.party_name
                  }
                : null
        }))
    },

    update: async (publicId, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const cleanedData = {}
        for (const [key, value] of Object.entries(data)) {
            if (value !== undefined) {
                if (key === 'tags' && value !== null) {
                    cleanedData[key] = typeof value === 'string' ? value : JSON.stringify(value)
                } else {
                    cleanedData[key] = value
                }
            }
        }

        const setClause = Object.keys(cleanedData)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(cleanedData), publicId, userId]

        const [result] = await connection.query(`UPDATE transactions SET ${setClause} WHERE publicId = ? AND userId = ? AND isDeleted = 0`, values)

        if (result.affectedRows === 0) return null
        return true
    },

    updateInternal: async (id, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const cleanedData = {}
        for (const [key, value] of Object.entries(data)) {
            if (value !== undefined) {
                if (key === 'tags' && value !== null) {
                    cleanedData[key] = typeof value === 'string' ? value : JSON.stringify(value)
                } else {
                    cleanedData[key] = value
                }
            }
        }

        const setClause = Object.keys(cleanedData)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(cleanedData), id, userId]

        await connection.query(`UPDATE transactions SET ${setClause} WHERE id = ? AND userId = ? AND isDeleted = 0`, values)
        return true
    },

    delete: async (publicId, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE transactions SET isDeleted = 1, updatedAt = ? WHERE publicId = ? AND userId = ?', [now, publicId, userId])
        return true
    },

    deleteInternal: async (id, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE transactions SET isDeleted = 1, updatedAt = ? WHERE id = ? AND userId = ?', [now, id, userId])
        return true
    },

    countAll: async (userId, filters, connection = pool) => {
        const { search, dateFrom, dateTo, categoryId, accountId, type, partyId, id } = filters
        let query = `
            SELECT COUNT(*) as count 
            FROM transactions t
            LEFT JOIN categories c ON t.categoryId = c.id
            LEFT JOIN accounts a ON t.accountId = a.id
            LEFT JOIN accounts ta ON t.targetAccountId = ta.id
            LEFT JOIN parties p ON t.partyId = p.id
            WHERE t.userId = ? AND t.isDeleted = 0 AND t.amount > 0
        `
        const params = [userId]

        if (id) {
            query += ' AND t.publicId = ?'
            params.push(id)
        }
        if (search) {
            const q = { query, params }
            applySearchFilter(search, q)
            query = q.query
        }
        if (dateFrom) {
            query += ' AND t.date >= ?'
            params.push(dateFrom)
        }
        if (dateTo) {
            query += ' AND t.date <= ?'
            params.push(dateTo)
        }
        if (categoryId && categoryId !== 'all') {
            query += CATEGORY_AND_SUBS
            params.push(categoryId, categoryId)
        }
        if (accountId && accountId !== 'all') {
            query += ' AND (a.publicId = ? OR ta.publicId = ?)'
            params.push(accountId, accountId)
        }
        if (type && type !== 'all') {
            query += ' AND t.type = ?'
            params.push(type)
        }
        if (partyId && partyId !== 'all') {
            query += ' AND p.publicId = ?'
            params.push(partyId)
        }

        const [rows] = await connection.query(query, params)
        return rows[0].count
    },

    getTotals: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT
                (SELECT SUM(balance) FROM accounts WHERE userId = ? AND isDeleted = 0) as totalBalance,
                SUM(CASE WHEN type = 'income' AND isDeleted = 0 THEN amount ELSE 0 END) as totalIncome,
                SUM(CASE WHEN type = 'expense' AND isDeleted = 0 THEN amount ELSE 0 END) as totalExpense
             FROM transactions WHERE userId = ?`,
            [userId, userId]
        )
        return {
            totalBalance: Number(rows[0].totalBalance || 0),
            totalsIncome: Number(rows[0].totalIncome || 0),
            totalsExpense: Number(rows[0].totalExpense || 0)
        }
    },

    findByRecurringId: async (recurringId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT 
                t.publicId, t.title, t.amount, t.type, t.date, t.notes,
                c.publicId as cat_publicId, c.name as cat_name, c.icon as cat_icon,
                a.publicId as acc_publicId, a.name as acc_name
            FROM transactions t
            LEFT JOIN categories c ON t.categoryId = c.id
            LEFT JOIN accounts a ON t.accountId = a.id
            JOIN recurring_transactions r ON r.id = t.recurringId AND r.publicId = ? AND r.userId = ?
            WHERE t.userId = ? AND t.isDeleted = 0 AND t.amount > 0
            ORDER BY t.date DESC`,
            [recurringId, userId, userId]
        )
        return rows.map((row) => ({
            id: row.publicId,
            publicId: row.publicId,
            title: row.title,
            amount: row.amount,
            type: row.type,
            date: row.date,
            notes: row.notes,
            categoryId: row.cat_publicId
                ? {
                      publicId: row.cat_publicId,
                      name: row.cat_name,
                      icon: row.cat_icon
                  }
                : null,
            accountId: row.acc_publicId
                ? {
                      publicId: row.acc_publicId,
                      name: row.acc_name
                  }
                : null
        }))
    },

    getReportSummary: async (userId, startDate, endDate, filters = {}, connection = pool) => {
        const { categoryId, accountId, type, partyId, search } = filters
        let query = `
            SELECT 
                SUM(CASE WHEN t.type IN ('income', 'INCOME') THEN t.amount ELSE 0 END) as income,
                SUM(CASE WHEN t.type IN ('expense', 'EXPENSE') THEN t.amount ELSE 0 END) as expense
            FROM transactions t
            LEFT JOIN categories c ON t.categoryId = c.id
            LEFT JOIN accounts a ON t.accountId = a.id
            LEFT JOIN accounts ta ON t.targetAccountId = ta.id
            LEFT JOIN parties p ON t.partyId = p.id
            WHERE t.userId = ? AND t.date >= ? AND t.date <= ? AND t.isDeleted = 0 AND t.amount > 0
              AND LOWER(TRIM(t.title)) NOT IN ('opening balance', 'initial balance', 'balance correction')
              AND ${NOT_ASSET_PURCHASE}
        `
        const params = [userId, startDate, endDate]

        if (search) {
            const q = { query, params }
            applySearchFilter(search, q)
            query = q.query
        }
        if (categoryId && categoryId !== 'all') {
            query += CATEGORY_AND_SUBS
            params.push(categoryId, categoryId)
        }
        if (accountId && accountId !== 'all') {
            query += ' AND (a.publicId = ? OR ta.publicId = ?)'
            params.push(accountId, accountId)
        }
        if (type && type !== 'all') {
            query += ' AND t.type = ?'
            params.push(type)
        }
        if (partyId && partyId !== 'all') {
            query += ' AND p.publicId = ?'
            params.push(partyId)
        }

        const [rows] = await connection.query(query, params)
        const income = Number(rows[0].income || 0)
        const expense = Number(rows[0].expense || 0)
        return { income, expense, savings: income - expense }
    },

    getReportByCategory: async (userId, startDate, endDate, type, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT 
                c.publicId as categoryId,
                COALESCE(c.name, 'Uncategorized') as categoryName,
                SUM(t.amount) as totalAmount
             FROM transactions t
             LEFT JOIN categories c ON t.categoryId = c.id
             WHERE t.userId = ? AND t.date >= ? AND t.date <= ? AND t.type = ? AND t.isDeleted = 0 AND t.amount > 0
               AND LOWER(TRIM(t.title)) NOT IN ('opening balance', 'initial balance', 'balance correction')
               AND ${NOT_ASSET_PURCHASE}
             GROUP BY c.id, c.name, c.publicId
             ORDER BY totalAmount DESC`,
            [userId, startDate, endDate, type]
        )

        const total = rows.reduce((acc, curr) => acc + Number(curr.totalAmount), 0)
        return rows.map((row) => ({
            ...row,
            percentageOfTotal: total > 0 ? ((row.totalAmount / total) * 100).toFixed(1) : 0
        }))
    },

    getReportTrend: async (userId, startDate, endDate, groupBy = 'day', shiftMinutes = 0, connection = pool) => {
        let dateFormat = '%Y-%m-%d'

        if (groupBy === 'month') {
            dateFormat = '%Y-%m'
        }

        // Counts what the overview counts, so the chart and the totals agree
        const [rows] = await connection.query(
            `SELECT 
                DATE_FORMAT(DATE_ADD(t.date, INTERVAL ? MINUTE), ?) as label,
                SUM(CASE WHEN t.type = 'income' AND LOWER(TRIM(t.title)) NOT IN ('opening balance', 'initial balance', 'balance correction') THEN t.amount ELSE 0 END) as income,
                SUM(CASE WHEN t.type = 'expense' AND LOWER(TRIM(t.title)) NOT IN ('opening balance', 'initial balance', 'balance correction') AND ${NOT_ASSET_PURCHASE} THEN t.amount ELSE 0 END) as expense,
                -- how the month moved the money in all accounts together
                SUM(CASE
                        WHEN t.type = 'income' THEN t.amount
                        WHEN t.type = 'expense' THEN -t.amount
                        WHEN t.type = 'debt' THEN IF(t.debtType = 'LENT', -t.amount, t.amount)
                        WHEN t.type = 'repayment' THEN IF(t.debtType IN ('REPAY_OUT', 'REPAYMENT_OUT'), -t.amount, t.amount)
                        ELSE 0
                    END) as netChange
             FROM transactions t
             WHERE t.userId = ? AND t.date >= ? AND t.date <= ? AND t.isDeleted = 0 AND t.amount > 0
             GROUP BY label
             ORDER BY label ASC`,
            [shiftMinutes, dateFormat, userId, startDate, endDate]
        )
        return rows
    }
}

export default transactionModel
