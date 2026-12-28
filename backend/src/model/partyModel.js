import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

/** isNpa is stored as 0/1; the app sees true/false. */
const shown = (row) => (row ? { ...row, isNpa: Boolean(Number(row.isNpa)) } : row)

const partyModel = {
    create: async (partyData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...partyData, createdAt: now, updatedAt: now }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        await connection.query(`INSERT INTO parties (${columns.join(', ')}) VALUES (${placeholders})`, values)
        const { userId: _, ...cleanData } = data
        return cleanData
    },

    findById: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT publicId, name, relation, phone, email, netDebt, isNpa, DATE_FORMAT(closedAt, "%Y-%m-%d") AS closedAt, closedReason, createdAt, updatedAt FROM parties WHERE publicId = ? AND userId = ? AND isDeleted = 0',
            [publicId, userId]
        )
        const party = rows[0]
        if (!party) return null
        return shown(party)
    },

    findByUserId: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT publicId, name, relation, phone, email, netDebt, isNpa, DATE_FORMAT(closedAt, "%Y-%m-%d") AS closedAt, closedReason, createdAt, updatedAt FROM parties WHERE userId = ? AND isDeleted = 0 ORDER BY createdAt DESC',
            [userId]
        )
        return rows.map(shown)
    },

    findByPublicIdInternal: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, name, relation, phone, email, netDebt, createdAt, updatedAt FROM parties WHERE publicId = ? AND userId = ? AND isDeleted = 0',
            [publicId, userId]
        )
        return rows[0] || null
    },

    findByIdInternal: async (id, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, name, relation, phone, email, netDebt, createdAt, updatedAt FROM parties WHERE id = ? AND userId = ? AND isDeleted = 0',
            [id, userId]
        )
        return rows[0] || null
    },

    update: async (publicId, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), publicId, userId]

        await connection.query(`UPDATE parties SET ${setClause} WHERE publicId = ? AND userId = ? AND isDeleted = 0`, values)
        const { userId: _, ...cleanUpdateData } = data
        return { publicId, ...cleanUpdateData }
    },

    updateInternal: async (id, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), id, userId]

        await connection.query(`UPDATE parties SET ${setClause} WHERE id = ? AND userId = ? AND isDeleted = 0`, values)
        return true
    },

    delete: async (publicId, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE parties SET isDeleted = 1, updatedAt = ? WHERE publicId = ? AND userId = ?', [now, publicId, userId])
        return true
    },

    deleteInternal: async (id, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE parties SET isDeleted = 1, updatedAt = ? WHERE id = ? AND userId = ?', [now, id, userId])
        return true
    },

    // The person's row, locked, as the balance a write-off must be worked out from
    findForUpdate: async (publicId, userId, connection) => {
        const [rows] = await connection.query('SELECT id, publicId, name, netDebt, isNpa FROM parties WHERE publicId = ? AND userId = ? AND isDeleted = 0 FOR UPDATE', [publicId, userId])
        return rows[0] || null
    },

    namesByUserId: async (userId, connection = pool) => {
        const [rows] = await connection.query('SELECT name FROM parties WHERE userId = ? AND isDeleted = 0', [userId])
        return rows.map((r) => r.name)
    },

    countByUserId: async (userId, connection = pool) => {
        const [rows] = await connection.query('SELECT COUNT(*) as count FROM parties WHERE userId = ? AND isDeleted = 0', [userId])
        return rows[0].count
    },

    updateNetDebt: async (publicId, userId, amount, connection = pool) => {
        const party = await partyModel.findByPublicIdInternal(publicId, userId, connection)
        if (party) {
            await partyModel.updateNetDebtInternal(party.id, userId, amount, connection)
        }
    },

    updateNetDebtInternal: async (id, userId, amount, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE parties SET netDebt = netDebt + ?, updatedAt = ? WHERE id = ? AND userId = ? AND isDeleted = 0', [
            amount,
            now,
            id,
            userId
        ])
    }
}

export default partyModel
