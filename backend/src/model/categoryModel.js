import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const categoryModel = {
    create: async (categoryData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...categoryData, createdAt: now, updatedAt: now }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        const [result] = await connection.query(`INSERT INTO categories (${columns.join(', ')}) VALUES (${placeholders})`, values)

        const createdCategory = { id: result.insertId, ...data }

        // Return nested parent category if present
        if (createdCategory.parentId) {
            const [parentRows] = await connection.query('SELECT publicId, name FROM categories WHERE id = ?', [createdCategory.parentId])
            if (parentRows[0]) {
                createdCategory.parentId = {
                    publicId: parentRows[0].publicId,
                    name: parentRows[0].name
                }
            }
        }

        // Remove internal fields
        delete createdCategory.id
        delete createdCategory.userId
        delete createdCategory.parentId

        return createdCategory
    },

    findById: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT c.publicId, c.name, c.type, c.icon, c.createdAt, c.updatedAt, 
                    p.publicId as parent_publicId, p.name as parent_name 
             FROM categories c
             LEFT JOIN categories p ON c.parentId = p.id
             WHERE c.publicId = ? AND c.userId = ? AND c.isDeleted = 0`,
            [publicId, userId]
        )
        const row = rows[0]
        if (!row) return null
        return {
            publicId: row.publicId,
            name: row.name,
            type: row.type,
            icon: row.icon,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            parentId: row.parent_publicId
                ? {
                      publicId: row.parent_publicId,
                      name: row.parent_name
                  }
                : null
        }
    },

    findByIdInternal: async (id, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT c.id, c.publicId, c.name, c.type, c.icon, c.parentId, c.createdAt, c.updatedAt 
             FROM categories c
             WHERE c.id = ? AND c.userId = ? AND c.isDeleted = 0`,
            [id, userId]
        )
        return rows[0] || null
    },

    findByPublicIdInternal: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT c.id, c.publicId, c.name, c.type, c.icon, c.parentId, c.createdAt, c.updatedAt 
             FROM categories c
             WHERE c.publicId = ? AND c.userId = ? AND c.isDeleted = 0`,
            [publicId, userId]
        )
        return rows[0] || null
    },

    findByName: async (userId, name, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT c.publicId, c.name, c.type, c.icon, c.createdAt, c.updatedAt, 
                    p.publicId as parent_publicId, p.name as parent_name 
             FROM categories c
             LEFT JOIN categories p ON c.parentId = p.id
             WHERE c.userId = ? AND c.name = ? AND c.isDeleted = 0`,
            [userId, name]
        )
        const row = rows[0]
        if (!row) return null
        return {
            publicId: row.publicId,
            name: row.name,
            type: row.type,
            icon: row.icon,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            parentId: row.parent_publicId
                ? {
                      publicId: row.parent_publicId,
                      name: row.parent_name
                  }
                : null
        }
    },

    findByUserId: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT c.publicId, c.name, c.type, c.icon, c.createdAt, c.updatedAt, 
                    p.publicId as parent_publicId, p.name as parent_name 
             FROM categories c
             LEFT JOIN categories p ON c.parentId = p.id
             LEFT JOIN (
                 SELECT categoryId, COUNT(*) AS usageCount
                 FROM transactions
                 WHERE userId = ? AND isDeleted = 0 AND categoryId IS NOT NULL
                 GROUP BY categoryId
             ) AS usage_stats ON usage_stats.categoryId = c.id
             WHERE c.userId = ? AND c.isDeleted = 0 
             ORDER BY COALESCE(usage_stats.usageCount, 0) DESC, c.name ASC, c.createdAt DESC`,
            [userId, userId]
        )
        return rows.map((row) => ({
            publicId: row.publicId,
            name: row.name,
            type: row.type,
            icon: row.icon,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            parentId: row.parent_publicId
                ? {
                      publicId: row.parent_publicId,
                      name: row.parent_name
                  }
                : null
        }))
    },

    update: async (publicId, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), publicId, userId]

        await connection.query(`UPDATE categories SET ${setClause} WHERE publicId = ? AND userId = ? AND isDeleted = 0`, values)
        const updatedCategory = { publicId, ...data }

        // Return nested parent category if present
        if (updatedCategory.parentId) {
            const [parentRows] = await connection.query('SELECT publicId, name FROM categories WHERE id = ?', [updatedCategory.parentId])
            if (parentRows[0]) {
                updatedCategory.parentId = {
                    publicId: parentRows[0].publicId,
                    name: parentRows[0].name
                }
            }
        }

        // Remove internal fields
        delete updatedCategory.id
        delete updatedCategory.userId
        delete updatedCategory.parentId

        return updatedCategory
    },

    updateInternal: async (id, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), id, userId]

        await connection.query(`UPDATE categories SET ${setClause} WHERE id = ? AND userId = ? AND isDeleted = 0`, values)
        return true
    },

    delete: async (publicId, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE categories SET isDeleted = 1, updatedAt = ? WHERE publicId = ? AND userId = ?', [now, publicId, userId])
        return true
    },

    deleteInternal: async (id, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE categories SET isDeleted = 1, updatedAt = ? WHERE id = ? AND userId = ?', [now, id, userId])
        return true
    },

    deleteSubCategories: async (parentPublicId, userId, connection = pool) => {
        const parent = await categoryModel.findByPublicIdInternal(parentPublicId, userId, connection)
        if (parent) {
            await categoryModel.deleteSubCategoriesInternal(parent.id, userId, connection)
        }
    },

    deleteSubCategoriesInternal: async (parentId, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE categories SET isDeleted = 1, updatedAt = ? WHERE parentId = ? AND userId = ?', [now, parentId, userId])
    },

    countByUserId: async (userId, connection = pool) => {
        const [rows] = await connection.query('SELECT COUNT(*) as count FROM categories WHERE userId = ? AND isDeleted = 0', [userId])
        return rows[0].count
    },

    insertMany: async (categoryData, connection = pool) => {
        const now = new Date()
        const data = categoryData.map((category) => ({ publicId: uuidv4(), ...category, createdAt: now, updatedAt: now }))

        const columns = Object.keys(data[0])
        const values = data.map((category) => Object.values(category))
        await connection.query(`INSERT INTO categories (${columns.join(', ')}) VALUES ?`, [values])
        return data
    }
}

export default categoryModel
