import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

export default {
    create: async (data, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const insertData = {
            publicId,
            ...data,
            createdAt: now,
            updatedAt: now
        }

        const columns = Object.keys(insertData)
        const values = Object.values(insertData)
        const placeholders = columns.map(() => '?').join(', ')

        const query = `INSERT INTO recurring_transactions (${columns.join(', ')}) VALUES (${placeholders})`
        await connection.execute(query, values)

        const { userId: _, categoryId: catId, accountId: accId, toAccountId: toAccId, ...cleanRecurring } = insertData

        // Fetch nested objects
        if (catId) {
            const [rows] = await connection.query('SELECT publicId, name, icon FROM categories WHERE id = ?', [catId])
            if (rows[0]) cleanRecurring.category = { publicId: rows[0].publicId, name: rows[0].name, icon: rows[0].icon }
        }
        if (accId) {
            const [rows] = await connection.query('SELECT publicId, name FROM accounts WHERE id = ?', [accId])
            if (rows[0]) cleanRecurring.account = { publicId: rows[0].publicId, name: rows[0].name }
        }
        if (toAccId) {
            const [rows] = await connection.query('SELECT publicId, name FROM accounts WHERE id = ?', [toAccId])
            if (rows[0]) cleanRecurring.toAccount = { publicId: rows[0].publicId, name: rows[0].name }
        }

        return cleanRecurring
    },

    findById: async (publicId, userId, connection = pool) => {
        const query = `
            SELECT 
                r.publicId, r.title, r.amount, r.type, r.frequency, r.startDate, r.nextDueDate, 
                r.status, r.entryType, r.notes, r.lastProcessedAt, r.createdAt, r.updatedAt,
                c.publicId as cat_publicId, c.name as cat_name, c.icon as cat_icon,
                a.publicId as acc_publicId, a.name as acc_name,
                ta.publicId as to_acc_publicId, ta.name as to_acc_name
            FROM recurring_transactions r
            LEFT JOIN categories c ON r.categoryId = c.id
            LEFT JOIN accounts a ON r.accountId = a.id
            LEFT JOIN accounts ta ON r.toAccountId = ta.id
            WHERE r.publicId = ? AND r.userId = ?`
        const [rows] = await connection.execute(query, [publicId, userId])
        const row = rows[0]
        if (!row) return null

        const { cat_publicId, cat_name, cat_icon, acc_publicId, acc_name, to_acc_publicId, to_acc_name, ...cleanRow } = row
        return {
            ...cleanRow,
            category: cat_publicId
                ? {
                      publicId: cat_publicId,
                      name: cat_name,
                      icon: cat_icon
                  }
                : null,
            account: acc_publicId
                ? {
                      publicId: acc_publicId,
                      name: acc_name
                  }
                : null,
            toAccount: to_acc_publicId
                ? {
                      publicId: to_acc_publicId,
                      name: to_acc_name
                  }
                : null
        }
    },

    findByPublicIdInternal: async (publicId, userId, connection = pool) => {
        const query = 'SELECT id FROM recurring_transactions WHERE publicId = ? AND userId = ?'
        const [rows] = await connection.execute(query, [publicId, userId])
        return rows[0] || null
    },

    findByIdInternal: async (id, userId, connection = pool) => {
        const query = `
            SELECT 
                id, publicId, title, amount, type, frequency, startDate, nextDueDate, 
                status, entryType, notes, lastProcessedAt, createdAt, updatedAt,
                categoryId, accountId, toAccountId
            FROM recurring_transactions 
            WHERE id = ? AND userId = ?`
        const [rows] = await connection.execute(query, [id, userId])
        return rows[0] || null
    },

    findAll: async (userId, connection = pool) => {
        const query = `
            SELECT 
                r.publicId, r.title, r.amount, r.type, r.frequency, r.startDate, r.nextDueDate, 
                r.status, r.entryType, r.notes, r.lastProcessedAt, r.createdAt, r.updatedAt,
                c.publicId as cat_publicId, c.name as cat_name, c.icon as cat_icon,
                a.publicId as acc_publicId, a.name as acc_name,
                ta.publicId as to_acc_publicId, ta.name as to_acc_name
            FROM recurring_transactions r
            LEFT JOIN categories c ON r.categoryId = c.id
            LEFT JOIN accounts a ON r.accountId = a.id
            LEFT JOIN accounts ta ON r.toAccountId = ta.id
            WHERE r.userId = ? 
            ORDER BY r.createdAt DESC
        `
        const [rows] = await connection.execute(query, [userId])
        return rows.map((row) => {
            const { cat_publicId, cat_name, cat_icon, acc_publicId, acc_name, to_acc_publicId, to_acc_name, ...cleanRow } = row
            return {
                ...cleanRow,
                category: cat_publicId
                    ? {
                          publicId: cat_publicId,
                          name: cat_name,
                          icon: cat_icon
                      }
                    : null,
                account: acc_publicId
                    ? {
                          publicId: acc_publicId,
                          name: acc_name
                      }
                    : null,
                toAccount: to_acc_publicId
                    ? {
                          publicId: to_acc_publicId,
                          name: to_acc_name
                      }
                    : null
            }
        })
    },

    update: async (publicId, userId, data, connection = pool) => {
        const now = new Date()
        const updateData = { ...data, updatedAt: now }
        const fields = []
        const values = []

        for (const [key, value] of Object.entries(updateData)) {
            if (value !== undefined) {
                fields.push(`${key} = ?`)
                values.push(value)
            }
        }

        if (fields.length === 0) return null

        values.push(publicId, userId)
        const query = `UPDATE recurring_transactions SET ${fields.join(', ')} WHERE publicId = ? AND userId = ?`
        await connection.execute(query, values)

        const { userId: _, categoryId: catId, accountId: accId, toAccountId: toAccId, ...cleanUpdateData } = updateData
        const updatedRecurring = { ...cleanUpdateData, publicId }

        // Fetch nested objects
        if (catId) {
            const [rows] = await connection.query('SELECT publicId, name, icon FROM categories WHERE id = ?', [catId])
            if (rows[0]) updatedRecurring.category = { publicId: rows[0].publicId, name: rows[0].name, icon: rows[0].icon }
        }
        if (accId) {
            const [rows] = await connection.query('SELECT publicId, name FROM accounts WHERE id = ?', [accId])
            if (rows[0]) updatedRecurring.account = { publicId: rows[0].publicId, name: rows[0].name }
        }
        if (toAccId) {
            const [rows] = await connection.query('SELECT publicId, name FROM accounts WHERE id = ?', [toAccId])
            if (rows[0]) updatedRecurring.toAccount = { publicId: rows[0].publicId, name: rows[0].name }
        }

        return updatedRecurring
    },

    updateInternal: async (id, userId, data, connection = pool) => {
        const now = new Date()
        const updateData = { ...data, updatedAt: now }
        const fields = []
        const values = []

        for (const [key, value] of Object.entries(updateData)) {
            if (value !== undefined) {
                fields.push(`${key} = ?`)
                values.push(value)
            }
        }

        if (fields.length === 0) return null

        values.push(id, userId)
        const query = `UPDATE recurring_transactions SET ${fields.join(', ')} WHERE id = ? AND userId = ?`
        await connection.execute(query, values)
        return true
    },

    delete: async (publicId, userId, connection = pool) => {
        const query = 'DELETE FROM recurring_transactions WHERE publicId = ? AND userId = ?'
        await connection.execute(query, [publicId, userId])
        return true
    },

    deleteInternal: async (id, userId, connection = pool) => {
        const query = 'DELETE FROM recurring_transactions WHERE id = ? AND userId = ?'
        await connection.execute(query, [id, userId])
        return true
    },

    countByUserId: async (userId, connection = pool) => {
        const query = 'SELECT COUNT(*) as count FROM recurring_transactions WHERE userId = ?'
        const [rows] = await connection.execute(query, [userId])
        return rows[0].count
    },

    pauseByAccount: async (accountPublicId, userId, connection = pool) => {
        const [result] = await connection.query(
            `UPDATE recurring_transactions r
             JOIN accounts a ON a.userId = r.userId AND a.id IN (r.accountId, r.toAccountId)
             SET r.status = 0, r.updatedAt = ?
             WHERE a.publicId = ? AND r.userId = ? AND r.status = 1`,
            [new Date(), accountPublicId, userId]
        )
        return result.affectedRows
    },

    findDue: async (date, connection = pool) => {
        const query = `
            SELECT 
                id, publicId, title, amount, type, frequency, startDate, nextDueDate, 
                status, entryType, notes, lastProcessedAt, categoryId, accountId, 
                toAccountId, userId
            FROM recurring_transactions 
            WHERE status = 1 AND nextDueDate <= ?`
        const [rows] = await connection.execute(query, [date])
        return rows
    },

    findUpcoming: async (userId, limit = 5, connection = pool) => {
        const query = `
            SELECT 
                r.publicId, r.title, r.amount, r.type, r.frequency, r.startDate, r.nextDueDate, 
                r.status, r.entryType, r.notes, r.lastProcessedAt, r.createdAt, r.updatedAt,
                c.publicId as cat_publicId, c.name as cat_name, c.icon as cat_icon
            FROM recurring_transactions r
            LEFT JOIN categories c ON r.categoryId = c.id
            WHERE r.userId = ? AND r.status = 1 AND r.nextDueDate >= CURDATE()
            ORDER BY r.nextDueDate ASC
            LIMIT ?
        `
        const [rows] = await connection.execute(query, [userId, limit])
        return rows.map((row) => {
            const { cat_publicId, cat_name, cat_icon, ...cleanRow } = row
            return {
                ...cleanRow,
                category: cat_publicId
                    ? {
                          publicId: cat_publicId,
                          name: cat_name,
                          icon: cat_icon
                      }
                    : null
            }
        })
    }
}
