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

    /**
     * Events the user is part of, newest first, with `my_status` (their own invite state).
     * Events they declined are left out. my_status is a subquery, so there is one row per event
     * even before the unique key (migration 017) exists. Also returns what a list row shows:
     * admin_name ("Riya invited you"), member_count (accepted) and pending_count (still invited).
     * ponytail: the outer filter runs after the inner query builds every event; move it onto `e` with EXISTS if this gets slow.
     */
    findByUserId: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT * FROM (
                 SELECT e.publicId, e.name, e.created_by, e.admin, e.status, e.created_at, e.updated_at,
                        (SELECT m.status FROM split_members m
                          WHERE m.event_id = e.publicId AND m.user_id = ?
                          ORDER BY FIELD(m.status, 'accepted', 'pending', 'rejected') LIMIT 1) AS my_status,
                        (SELECT COUNT(*) FROM split_members m WHERE m.event_id = e.publicId AND m.status = 'accepted') AS member_count,
                        (SELECT COUNT(*) FROM split_members m WHERE m.event_id = e.publicId AND m.status = 'pending') AS pending_count,
                        (SELECT CONCAT(u.firstName, ' ', u.lastName) FROM users u WHERE u.publicId = e.admin LIMIT 1) AS admin_name
                 FROM split_events e
                 WHERE e.isDeleted = 0
             ) x
             WHERE (x.admin = ? OR x.my_status IS NOT NULL) AND (x.my_status IS NULL OR x.my_status <> 'rejected')
             ORDER BY x.created_at DESC`,
            [userId, userId]
        )
        return rows
    },

    /** Row-locks the event and returns its status, so a spend cannot slip in while it is being completed. */
    lockStatus: async (publicId, connection = pool) => {
        const [rows] = await connection.query('SELECT status FROM split_events WHERE publicId = ? AND isDeleted = 0 FOR UPDATE', [publicId])
        return rows[0]?.status || null
    },

    /** active -> completed, only for the admin and only once. False means nothing changed. */
    complete: async (publicId, adminId, connection = pool) => {
        const [result] = await connection.query(
            'UPDATE split_events SET status = \'completed\' WHERE publicId = ? AND admin = ? AND status = \'active\' AND isDeleted = 0',
            [publicId, adminId]
        )
        return result.affectedRows > 0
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
