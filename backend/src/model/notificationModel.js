import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

// An SMS notification whose SMS still waits for Add or Ignore stays until answered.
const WAITING = `n.type = 'ACTION' AND EXISTS (
                  SELECT 1 FROM pending_sms_transactions p
                  WHERE p.user_id = n.user_id AND p.status = 'PENDING' AND n.message LIKE CONCAT('%', p.publicId, '%')
              )`

const notificationModel = {
    create: async (notificationData, connection = pool) => {
        const publicId = uuidv4()
        const { userId, title, message, type = 'INFO' } = notificationData

        const [result] = await connection.query(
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
        const [result] = await pool.query(
            `DELETE n FROM system_notifications n WHERE n.publicId = ? AND n.user_id = ? AND NOT (${WAITING})`,
            [publicId, userId]
        )
        return result.affectedRows === 1
    },

    // Removes read notifications, all of them or only those older than `olderThanDays`.
    // An SMS still waiting for the user's answer stays.
    clearRead: async (userId, olderThanDays) => {
        const query = `DELETE n FROM system_notifications n
            WHERE n.user_id = ? AND n.is_read = TRUE${olderThanDays ? ' AND n.created_at < NOW() - INTERVAL ? DAY' : ''}
              AND NOT (${WAITING})`
        await pool.query(query, olderThanDays ? [userId, olderThanDays] : [userId])
        return true
    },

    // One alert per key, ever: the key outlives the notification, so removing it does not bring it back.
    createOnce: async (alertKey, notificationData) => {
        const [result] = await pool.query(`INSERT IGNORE INTO sent_alerts (user_id, alertKey) VALUES (?, ?)`, [notificationData.userId, alertKey])
        if (result.affectedRows !== 1) return null
        return notificationModel.create(notificationData)
    },

    // Everyone an alert may go to, with the time zone their day is counted in
    recipients: async () => {
        const [rows] = await pool.query(`SELECT id, timezone FROM users`)
        return rows
    },

    exists: async (publicId, userId) => {
        const [rows] = await pool.query(`SELECT 1 FROM system_notifications WHERE publicId = ? AND user_id = ?`, [publicId, userId])
        return rows.length === 1
    },

    countUnread: async (userId) => {
        const query = `SELECT COUNT(*) as count FROM system_notifications WHERE user_id = ? AND is_read = FALSE`
        const [rows] = await pool.query(query, [userId])
        return rows[0].count
    }
}

export default notificationModel
