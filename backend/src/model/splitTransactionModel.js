import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const splitTransactionModel = {
    create: async (txData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...txData, created_at: now, updated_at: now }
        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        await connection.query(`INSERT INTO split_transactions (${columns.join(', ')}) VALUES (${placeholders})`, values)
        return data
    },

    findByEventId: async (eventId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT st.publicId as split_tx_id, st.event_id, st.transaction_id, st.paid_by,
             t.amount, t.title as description, t.date, t.categoryId,
             CONCAT(u.firstName, ' ', u.lastName) as paid_by_name
             FROM split_transactions st
             JOIN transactions t ON st.transaction_id = t.publicId
             LEFT JOIN users u ON st.paid_by = u.publicId
             WHERE st.event_id = ? AND t.isDeleted = 0
             ORDER BY t.date DESC`,
            [eventId]
        )
        return rows
    }
}

export default splitTransactionModel
