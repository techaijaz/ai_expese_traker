import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const notificationModel = {
    create: async (notificationData) => {
        const publicId = uuidv4()
        const { userId, title, message, type = 'INFO' } = notificationData

        const [result] = await pool.query(
            `INSERT INTO system_notifications (publicId, user_id, title, message, type) VALUES (?, ?, ?, ?, ?)`,
            [publicId, userId, title, message, type]
        )

        return {
            id: result.insertId,
            publicId,
            userId,
            title,
            message,
            type,
            isRead: false
        }
    },

    findAll: async (userId) => {
        const query = `
            SELECT id, publicId, title, message, type, is_read as isRead, created_at as createdAt
            FROM system_notifications
            WHERE user_id = ?
            ORDER BY created_at DESC
        `
        const [rows] = await pool.query(query, [userId])
        return rows
    },

    markAsRead: async (publicId, userId) => {
        const query = `UPDATE system_notifications SET is_read = TRUE WHERE publicId = ? AND user_id = ?`
        await pool.query(query, [publicId, userId])
        return true
    },

    markAllAsRead: async (userId) => {
        const query = `UPDATE system_notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE`
        await pool.query(query, [userId])
        return true
    },

    delete: async (publicId, userId) => {
        const query = `DELETE FROM system_notifications WHERE publicId = ? AND user_id = ?`
        await pool.query(query, [publicId, userId])
        return true
    },

    // Removes read notifications, all of them or only those older than `olderThanDays`.
    // An SMS still waiting for the user's answer stays.
    clearRead: async (userId, olderThanDays) => {
        const query = `DELETE n FROM system_notifications n
            WHERE n.user_id = ? AND n.is_read = TRUE${olderThanDays ? ' AND n.created_at < NOW() - INTERVAL ? DAY' : ''}
              AND NOT (n.type = 'ACTION' AND EXISTS (
                  SELECT 1 FROM pending_sms_transactions p
                  WHERE p.user_id = n.user_id AND p.status = 'PENDING' AND n.message LIKE CONCAT('%', p.publicId, '%')
              ))`
        await pool.query(query, olderThanDays ? [userId, olderThanDays] : [userId])
        return true
    },

    countUnread: async (userId) => {
        const query = `SELECT COUNT(*) as count FROM system_notifications WHERE user_id = ? AND is_read = FALSE`
        const [rows] = await pool.query(query, [userId])
        return rows[0].count
    }
}

export default notificationModel
