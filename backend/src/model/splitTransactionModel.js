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

    /** The event a transaction was added for (with its name), or null when it is an ordinary entry. */
    findEventOfTransaction: async (transactionPublicId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT st.event_id, e.name, e.status FROM split_transactions st JOIN split_events e ON e.publicId = st.event_id WHERE st.transaction_id = ? LIMIT 1',
            [transactionPublicId]
        )
        return rows[0] || null
    },

    /** One live spend of one event, for the person changing it. Null when it is not in this event or was already removed. */
    findSpend: async (eventId, spendId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT st.publicId AS split_tx_id, st.event_id, st.transaction_id, st.paid_by
             FROM split_transactions st JOIN transactions t ON t.publicId = st.transaction_id
             WHERE st.publicId = ? AND st.event_id = ? AND t.isDeleted = 0`,
            [spendId, eventId]
        )
        return rows[0] || null
    },

    findByEventId: async (eventId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT st.publicId as split_tx_id, st.event_id, st.transaction_id, st.paid_by,
             t.amount, t.title as description, t.date, c.name AS categoryName, c.icon AS categoryIcon, c.publicId AS categoryPublicId, a.publicId AS accountPublicId, a.name AS accountName,
             CONCAT(u.firstName, ' ', u.lastName) as paid_by_name
             FROM split_transactions st
             JOIN transactions t ON st.transaction_id = t.publicId
             LEFT JOIN categories c ON c.id = t.categoryId
             LEFT JOIN accounts a ON a.id = t.accountId
             LEFT JOIN users u ON st.paid_by = u.publicId
             WHERE st.event_id = ? AND t.isDeleted = 0
             ORDER BY t.date DESC`,
            [eventId]
        )
        return rows
    }
}

export default splitTransactionModel
