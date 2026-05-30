import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const budgetPeriodModel = {
    upsert: async (budgetPeriodData, connection = null) => {
        const executor = connection || pool

        // Check if exists
        const checkQuery = `
            SELECT id, publicId FROM budget_periods 
            WHERE userId = ? AND budgetId = ? AND month = ? AND year = ?
        `
        const [existing] = await executor.query(checkQuery, [
            budgetPeriodData.userId,
            budgetPeriodData.budgetId,
            budgetPeriodData.month,
            budgetPeriodData.year
        ])

        if (existing.length > 0) {
            const id = existing[0].id
            const now = new Date()
            const updateQuery = `
                UPDATE budget_periods 
                SET spentAmount = ?, allocatedAmount = ?, isAlertSent = ?, updatedAt = ?
                WHERE id = ?
            `
            await executor.query(updateQuery, [
                budgetPeriodData.spentAmount,
                budgetPeriodData.allocatedAmount,
                budgetPeriodData.isAlertSent ? 1 : 0,
                now,
                id
            ])
            const createdPeriod = { publicId: existing[0].publicId, ...budgetPeriodData }

            // Return nested budget if present
            if (createdPeriod.budgetId) {
                const [budgetRows] = await executor.query(
                    'SELECT b.publicId, c.name FROM budgets b LEFT JOIN categories c ON b.categoryId = c.id WHERE b.id = ?',
                    [createdPeriod.budgetId]
                )
                if (budgetRows[0]) {
                    createdPeriod.budgetId = {
                        id: budgetRows[0].publicId,
                        name: budgetRows[0].name
                    }
                }
            }

            return createdPeriod
        } else {
            const publicId = uuidv4()
            const now = new Date()
            const data = {
                publicId,
                ...budgetPeriodData,
                isAlertSent: budgetPeriodData.isAlertSent ? 1 : 0,
                createdAt: now,
                updatedAt: now
            }

            const columns = Object.keys(data)
            const values = Object.values(data)
            const placeholders = columns.map(() => '?').join(', ')

            await executor.query(`INSERT INTO budget_periods (${columns.join(', ')}) VALUES (${placeholders})`, values)
            const createdPeriod = { ...data }

            // Return nested budget if present
            if (createdPeriod.budgetId) {
                const [budgetRows] = await executor.query(
                    'SELECT b.publicId, c.name FROM budgets b LEFT JOIN categories c ON b.categoryId = c.id WHERE b.id = ?',
                    [createdPeriod.budgetId]
                )
                if (budgetRows[0]) {
                    createdPeriod.budgetId = {
                        id: budgetRows[0].publicId,
                        name: budgetRows[0].name
                    }
                }
            }

            return createdPeriod
        }
    },

    findById: async (publicId, userId) => {
        const [rows] = await pool.query(
            `SELECT bp.*, b.publicId as budget_publicId, c.name as budget_name 
             FROM budget_periods bp
             LEFT JOIN budgets b ON bp.budgetId = b.id
             LEFT JOIN categories c ON b.categoryId = c.id
             WHERE bp.publicId = ? AND bp.userId = ?`,
            [publicId, userId]
        )
        const row = rows[0]
        if (!row) return null
        return {
            ...row,
            budgetId: row.budget_publicId
                ? {
                      id: row.budget_publicId,
                      name: row.budget_name
                  }
                : null
        }
    },

    findByPublicIdInternal: async (publicId, userId) => {
        const [rows] = await pool.query('SELECT id FROM budget_periods WHERE publicId = ? AND userId = ?', [publicId, userId])
        return rows[0] || null
    },

    findByIdInternal: async (id, userId) => {
        const [rows] = await pool.query(
            'SELECT id, publicId, userId, budgetId, month, year, allocatedAmount, spentAmount, isAlertSent, createdAt, updatedAt FROM budget_periods WHERE id = ? AND userId = ?',
            [id, userId]
        )
        return rows[0] || null
    },

    findOne: async (filter) => {
        const query = `
            SELECT bp.*, b.publicId as budget_publicId, c.name as budget_name 
            FROM budget_periods bp
            LEFT JOIN budgets b ON bp.budgetId = b.id
            LEFT JOIN categories c ON b.categoryId = c.id
            WHERE bp.userId = ? AND bp.budgetId = ? AND bp.month = ? AND bp.year = ?
        `
        const [rows] = await pool.query(query, [filter.userId, filter.budgetId, filter.month, filter.year])
        const row = rows[0]
        if (!row) return null
        return {
            ...row,
            budgetId: row.budget_publicId
                ? {
                      id: row.budget_publicId,
                      name: row.budget_name
                  }
                : null
        }
    },

    updateAlertStatusInternal: async (id, isAlertSent) => {
        const now = new Date()
        const query = 'UPDATE budget_periods SET isAlertSent = ?, updatedAt = ? WHERE id = ?'
        await pool.query(query, [isAlertSent ? 1 : 0, now, id])
    }
}

export default budgetPeriodModel
