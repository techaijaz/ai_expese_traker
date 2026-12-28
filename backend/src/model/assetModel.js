import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const assetModel = {
    create: async (assetData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...assetData, createdAt: now, updatedAt: now }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        await connection.query(`INSERT INTO assets (${columns.join(', ')}) VALUES (${placeholders})`, values)
        const { userId: _, ...cleanData } = data
        return cleanData
    },

    findById: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT publicId, name, type, quantity, unit, variety, salePercent, currentValue, initialValue, acquiredAt, description, (transactionId IS NOT NULL) AS hasPurchase, createdAt, updatedAt FROM assets WHERE publicId = ? AND userId = ? AND isDeleted = 0',
            [publicId, userId]
        )
        const asset = rows[0]
        if (!asset) return null
        return asset
    },

    findByPublicIdInternal: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query('SELECT id FROM assets WHERE publicId = ? AND userId = ? AND isDeleted = 0', [publicId, userId])
        return rows[0] || null
    },

    findByIdInternal: async (id, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, name, type, quantity, unit, variety, salePercent, currentValue, initialValue, acquiredAt, description, transactionId, createdAt, updatedAt FROM assets WHERE id = ? AND userId = ? AND isDeleted = 0',
            [id, userId]
        )
        return rows[0] || null
    },

    findAll: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT publicId, name, type, quantity, unit, variety, salePercent, currentValue, initialValue, acquiredAt, description, (transactionId IS NOT NULL) AS hasPurchase, createdAt, updatedAt FROM assets WHERE userId = ? AND isDeleted = 0 ORDER BY acquiredAt DESC, createdAt DESC',
            [userId]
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

        await connection.query(`UPDATE assets SET ${setClause} WHERE publicId = ? AND userId = ? AND isDeleted = 0`, values)
        const { userId: _, ...cleanUpdateData } = data
        return { publicId, ...cleanUpdateData }
    },

    delete: async (publicId, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE assets SET isDeleted = 1, updatedAt = ? WHERE publicId = ? AND userId = ?', [now, publicId, userId])
        return true
    },

    deleteByTransactionId: async (transactionId, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE assets SET isDeleted = 1, updatedAt = ? WHERE transactionId = ? AND userId = ?', [now, transactionId, userId])
        return true
    },

    findRate: async (userId, type, variety, connection = pool) => {
        const [rows] = await connection.query('SELECT ratePerUnit FROM asset_rates WHERE userId = ? AND type = ? AND variety = ?', [userId, type, variety])
        return rows[0] ? Number(rows[0].ratePerUnit) : null
    },

    findRates: async (userId, connection = pool) => {
        const [rows] = await connection.query('SELECT type, variety, ratePerUnit, updatedAt FROM asset_rates WHERE userId = ? ORDER BY type, variety', [userId])
        return rows
    },

    saveRate: async (userId, type, variety, ratePerUnit, connection = pool) => {
        await connection.query(
            'INSERT INTO asset_rates (userId, type, variety, ratePerUnit, updatedAt) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE ratePerUnit = VALUES(ratePerUnit), updatedAt = VALUES(updatedAt)',
            [userId, type, variety, ratePerUnit, new Date()]
        )
    },

    /** Every lot of this metal with a sale percent is worth grams times the new rate times that percent. Returns how many lots moved. */
    repriceByRate: async (userId, type, ratePerUnit, connection = pool) => {
        const [result] = await connection.query(
            'UPDATE assets SET currentValue = ROUND(quantity * ? * salePercent / 100, 2), updatedAt = ? WHERE userId = ? AND type = ? AND salePercent IS NOT NULL AND isDeleted = 0',
            [ratePerUnit, new Date(), userId, type]
        )
        return result.affectedRows
    },

    countByUserId: async (userId, connection = pool) => {
        const [rows] = await connection.query('SELECT COUNT(*) as count FROM assets WHERE userId = ? AND isDeleted = 0', [userId])
        return rows[0].count
    }
}

export default assetModel
