import pool from '../config/database.js'

const splitMemberModel = {
    addMember: async (memberData, connection = pool) => {
        const now = new Date()
        const data = { ...memberData, created_at: now, updated_at: now }
        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        const [result] = await connection.query(`INSERT INTO split_members (${columns.join(', ')}) VALUES (${placeholders})`, values)
        return { id: result.insertId, ...data }
    },

    findByEventId: async (eventId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT sm.id, sm.event_id, sm.user_id, sm.invite_email, sm.invite_mobile, sm.status,
             CONCAT(u.firstName, ' ', u.lastName) as user_name
             FROM split_members sm
             LEFT JOIN users u ON sm.user_id = u.publicId
             WHERE sm.event_id = ?`,
            [eventId]
        )
        return rows
    },

    findByUserIdAndEventId: async (userId, eventId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, event_id, user_id, status FROM split_members WHERE event_id = ? AND user_id = ?',
            [eventId, userId]
        )
        return rows[0] || null
    },

    findByEmailAndEventId: async (email, eventId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, event_id, user_id, status FROM split_members WHERE event_id = ? AND invite_email = ?',
            [eventId, email]
        )
        return rows[0] || null
    },

    /** pending -> accepted/rejected, and only while the event is still active. False means nothing changed. */
    answerInvite: async (id, status, connection = pool) => {
        const [result] = await connection.query(
            `UPDATE split_members sm JOIN split_events e ON e.publicId = sm.event_id
             SET sm.status = ? WHERE sm.id = ? AND sm.status = 'pending' AND e.status = 'active'`,
            [status, id]
        )
        return result.affectedRows > 0
    },

    updateStatus: async (id, status, connection = pool) => {
        await connection.query(
            'UPDATE split_members SET status = ? WHERE id = ?',
            [status, id]
        )
        return true
    }
}

export default splitMemberModel
