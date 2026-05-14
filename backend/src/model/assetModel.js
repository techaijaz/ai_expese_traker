import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const assetModel = {
    create: async (assetData) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...assetData, createdAt: now, updatedAt: now }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        await pool.query(`INSERT INTO assets (${columns.join(', ')}) VALUES (${placeholders})`, values)
        const { userId: _, ...cleanData } = data
        return cleanData
    },

    findById: async (publicId, userId) => {
        const [rows] = await pool.query(
            'SELECT publicId, name, type, currentValue, initialValue, acquiredAt, description, createdAt, updatedAt FROM assets WHERE publicId = ? AND userId = ? AND isDeleted = 0',
            [publicId, userId]
        )
        const asset = rows[0]
        if (!asset) return null
        return asset
    },

    findByPublicIdInternal: async (publicId, userId) => {
        const [rows] = await pool.query('SELECT id FROM assets WHERE publicId = ? AND userId = ? AND isDeleted = 0', [publicId, userId])
        return rows[0] || null
    },

    findByIdInternal: async (id, userId) => {
        const [rows] = await pool.query(
            'SELECT id, publicId, name, type, currentValue, initialValue, acquiredAt, description, createdAt, updatedAt FROM assets WHERE id = ? AND userId = ? AND isDeleted = 0',
            [id, userId]
        )
        return rows[0] || null
    },

    findAll: async (userId) => {
        const [rows] = await pool.query(
            'SELECT publicId, name, type, currentValue, initialValue, acquiredAt, description, createdAt, updatedAt FROM assets WHERE userId = ? AND isDeleted = 0 ORDER BY createdAt DESC',
            [userId]
        )
        return rows
    },

    update: async (publicId, userId, updateData) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), publicId, userId]

        await pool.query(`UPDATE assets SET ${setClause} WHERE publicId = ? AND userId = ? AND isDeleted = 0`, values)
        const { userId: _, ...cleanUpdateData } = data
        return { publicId, ...cleanUpdateData }
    },

    delete: async (publicId, userId) => {
        const now = new Date()
        await pool.query('UPDATE assets SET isDeleted = 1, updatedAt = ? WHERE publicId = ? AND userId = ?', [now, publicId, userId])
        return true
    },

    countByUserId: async (userId) => {
        const [rows] = await pool.query('SELECT COUNT(*) as count FROM assets WHERE userId = ? AND isDeleted = 0', [userId])
        return rows[0].count
    }
}

export default assetModel
