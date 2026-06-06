import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const splitEventModel = {
    create: async (eventData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...eventData, created_at: now, updated_at: now }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        await connection.query(`INSERT INTO split_events (${columns.join(', ')}) VALUES (${placeholders})`, values)
        return data
    },

    findById: async (publicId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT publicId, name, created_by, admin, status, created_at, updated_at FROM split_events WHERE publicId = ? AND isDeleted = 0',
            [publicId]
        )
        return rows[0] || null
    },

    findByIdInternal: async (publicId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, name, created_by, admin, status FROM split_events WHERE publicId = ? AND isDeleted = 0',
            [publicId]
        )
        return rows[0] || null
    },

    findByUserId: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT e.publicId, e.name, e.created_by, e.admin, e.status, e.created_at, e.updated_at 
             FROM split_events e
             LEFT JOIN split_members m ON e.publicId = m.event_id
             WHERE (e.admin = ? OR m.user_id = ?) AND e.isDeleted = 0
             GROUP BY e.publicId
             ORDER BY e.created_at DESC`,
            [userId, userId]
        )
        return rows
    },

    updateStatus: async (publicId, adminId, status, connection = pool) => {
        const [result] = await connection.query(
            'UPDATE split_events SET status = ? WHERE publicId = ? AND admin = ? AND isDeleted = 0',
            [status, publicId, adminId]
        )
        return result.affectedRows > 0
    }
}

export default splitEventModel
