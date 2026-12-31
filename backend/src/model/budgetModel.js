import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const budgetModel = {
    create: async (budgetData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = {
            publicId,
            ...budgetData,
            period: budgetData.period || 'Monthly',
            alertThreshold: budgetData.alertThreshold || 80,
            rollover: budgetData.rollover ? 1 : 0,
            isActive: 1,
            createdAt: now,
            updatedAt: now
        }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        await connection.query(`INSERT INTO budgets (${columns.join(', ')}) VALUES (${placeholders})`, values)

        // the numeric id stays inside the server
        const { userId: _, categoryId: catId, ...cleanBudget } = data

        // Return nested category if present
        if (catId) {
            const [catRows] = await connection.query('SELECT publicId, name, icon FROM categories WHERE id = ?', [catId])
            if (catRows[0]) {
                cleanBudget.category = {
                    publicId: catRows[0].publicId,
                    name: catRows[0].name,
                    icon: catRows[0].icon
                }
            }
        }

        return cleanBudget
    },

    findById: async (publicId, userId) => {
        const [rows] = await pool.query(
            `SELECT b.id, b.publicId, b.amount, b.period, b.alertThreshold, b.rollover, b.notes, b.isActive, b.createdAt, b.updatedAt,
                    c.publicId as cat_publicId, c.name as cat_name, c.icon as cat_icon
             FROM budgets b
             JOIN categories c ON b.categoryId = c.id
             WHERE b.publicId = ? AND b.userId = ? AND b.isActive = 1`,
            [publicId, userId]
        )
        const row = rows[0]
        if (!row) return null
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
    },

    findByPublicIdInternal: async (publicId, userId) => {
        const [rows] = await pool.query('SELECT id FROM budgets WHERE publicId = ? AND userId = ? AND isActive = 1', [publicId, userId])
        return rows[0] || null
    },

    findByIdInternal: async (id, userId) => {
        const [rows] = await pool.query(
            `SELECT b.id, b.publicId, b.amount, b.period, b.alertThreshold, b.rollover, b.notes, b.isActive, b.createdAt, b.updatedAt,
                    b.categoryId as internalCategoryId, c.publicId as categoryId
             FROM budgets b
             JOIN categories c ON b.categoryId = c.id
             WHERE b.id = ? AND b.userId = ? AND b.isActive = 1`,
            [id, userId]
        )
        return rows[0] || null
    },

    findOne: async (filter, connection = pool) => {
        let query = `
            SELECT b.id, b.categoryId, b.publicId, b.amount, b.period, b.alertThreshold, b.rollover, b.notes, b.isActive, b.createdAt, b.updatedAt,
                   c.publicId as cat_publicId, c.name as cat_name, c.icon as cat_icon
            FROM budgets b
            JOIN categories c ON b.categoryId = c.id
            WHERE 1=1`
        const values = []

        if (filter.userId) {
            query += ' AND b.userId = ?'
            values.push(filter.userId)
        }
        if (filter.categoryId) {
            query += ' AND b.categoryId = ?'
            values.push(filter.categoryId)
        }
        if (filter.isActive !== undefined) {
            query += ' AND b.isActive = ?'
            values.push(filter.isActive ? 1 : 0)
        }
        if (filter.publicId) {
            query += ' AND b.publicId = ?'
            values.push(filter.publicId)
        }

        query += ' LIMIT 1'
        const [rows] = await connection.query(query, values)
        const row = rows[0]
        if (!row) return null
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
    },

    update: async (publicId, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data).map((val) => (typeof val === 'boolean' ? (val ? 1 : 0) : val)), publicId, userId]

        const query = `UPDATE budgets SET ${setClause} WHERE publicId = ? AND userId = ?`
        await connection.query(query, values)
        const { userId: _, categoryId: catId, ...cleanUpdateData } = data
        const updatedBudget = { ...cleanUpdateData, publicId }

        // Return nested category if present
        if (catId) {
            const [catRows] = await connection.query('SELECT publicId, name, icon FROM categories WHERE id = ?', [catId])
            if (catRows[0]) {
                updatedBudget.category = {
                    publicId: catRows[0].publicId,
                    name: catRows[0].name,
                    icon: catRows[0].icon
                }
            }
        }

        return updatedBudget
    },

    delete: async (publicId, userId) => {
        const now = new Date()
        await pool.query('UPDATE budgets SET isActive = 0, updatedAt = ? WHERE publicId = ? AND userId = ?', [now, publicId, userId])
        return true
    },

    /**
     * Live budgets that would count the same money as one on this category: the category itself,
     * its parent, or any of its subcategories. A budget of a deleted category is not counted.
     */
    findOverlapping: async (userId, category, exceptPublicId = null, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT b.categoryId, c.name FROM budgets b
             JOIN categories c ON c.id = b.categoryId AND c.isDeleted = 0
             WHERE b.userId = ? AND b.isActive = 1
               AND (b.categoryId = ? OR b.categoryId = ? OR c.parentId = ?)
               AND (? IS NULL OR b.publicId <> ?)`,
            [userId, category.id, category.parentId ?? null, category.id, exceptPublicId, exceptPublicId]
        )
        return rows
    },

    /** The live budgets on exactly these categories. */
    findForCategory: async (userId, categoryIds, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT b.categoryId FROM budgets b
             JOIN categories c ON c.id = b.categoryId AND c.isDeleted = 0
             WHERE b.userId = ? AND b.isActive = 1 AND b.categoryId IN (?)`,
            [userId, categoryIds]
        )
        return rows
    },

    /** A deleted category takes its budget, and its subcategories' budgets, with it. */
    deactivateForCategory: async (categoryId, userId, connection = pool) => {
        await connection.query(
            `UPDATE budgets SET isActive = 0, updatedAt = ?
             WHERE userId = ? AND isActive = 1
               AND (categoryId = ? OR categoryId IN (SELECT id FROM categories WHERE parentId = ? AND userId = ?))`,
            [new Date(), userId, categoryId, categoryId, userId]
        )
        return true
    },

    count: async (filter) => {
        let query = 'SELECT COUNT(*) as count FROM budgets WHERE 1=1'
        const values = []

        if (filter.userId) {
            query += ' AND userId = ?'
            values.push(filter.userId)
        }
        if (filter.isActive !== undefined) {
            query += ' AND isActive = ?'
            values.push(filter.isActive ? 1 : 0)
        }

        const [rows] = await pool.query(query, values)
        return rows[0].count
    },

    /** Every live budget, with what its category and subcategories spent between from and to. */
    findAllWithSpent: async (userId, from, to) => {
        const [rows] = await pool.query(
            `SELECT b.id, b.publicId, b.amount, b.notes,
                    c.publicId AS cat_publicId, c.name AS cat_name, c.icon AS cat_icon,
                    (SELECT COALESCE(SUM(t.amount), 0) FROM transactions t
                     WHERE t.userId = b.userId AND t.isDeleted = 0 AND t.type = 'expense'
                       AND t.date >= ? AND t.date <= ?
                       AND t.categoryId IN (SELECT s.id FROM categories s WHERE s.id = b.categoryId OR s.parentId = b.categoryId)
                    ) AS spent
             FROM budgets b
             JOIN categories c ON c.id = b.categoryId AND c.isDeleted = 0
             WHERE b.userId = ? AND b.isActive = 1
             ORDER BY b.createdAt`,
            [from, to, userId]
        )
        return rows
    },

    findAll: async (userId) => {
        const query = `
            SELECT 
                b.id, b.publicId, b.amount, b.period, b.alertThreshold, b.rollover, b.notes, b.isActive, b.createdAt, b.updatedAt,
                c.publicId as cat_publicId, c.name as cat_name, c.icon as cat_icon
            FROM budgets b
            JOIN categories c ON b.categoryId = c.id
            WHERE b.userId = ? AND b.isActive = 1
        `
        const [rows] = await pool.query(query, [userId])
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

export default budgetModel
