import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const smsModel = {
    // `connection` puts the insert inside a transaction the caller runs
    create: async (smsData, connection = pool) => {
        const publicId = uuidv4()
        const { userId, sender, smsContent, parsedAmount, parsedType, merchant, matchedAccountId, receivedAt = null } = smsData

        const [result] = await connection.query(
            `INSERT INTO pending_sms_transactions (publicId, user_id, sender, sms_content, parsed_amount, parsed_type, merchant, matched_account_id, received_at, status) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
            [publicId, userId, sender, smsContent, parsedAmount, parsedType, merchant, matchedAccountId, receivedAt]
        )
        return {
            id: result.insertId,
            publicId,
            userId,
            sender,
            smsContent,
            parsedAmount,
            parsedType,
            merchant,
            matchedAccountId,
            status: 'PENDING'
        }
    },

    // The same SMS sent again: a phone retry, whatever became of the first one. When the phone says when the SMS
    // arrived, the same text at the same moment is the same SMS at any age; without it (an older app) two minutes.
    hasRecentDuplicate: async (userId, smsContent, receivedAt = null, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT 1 FROM pending_sms_transactions
             WHERE user_id = ? AND sms_content = ?
               AND ((? IS NOT NULL AND received_at = ?) OR (? IS NULL AND created_at > NOW() - INTERVAL 2 MINUTE)) LIMIT 1`,
            [userId, smsContent, receivedAt, receivedAt, receivedAt]
        )
        return rows.length === 1
    },

    findById: async (publicId, userId) => {
        const [rows] = await pool.query(
            `SELECT id, publicId, user_id as userId, sender, sms_content as smsContent, parsed_amount as parsedAmount, parsed_type as parsedType, merchant, matched_account_id as matchedAccountId, status, created_at as createdAt, received_at as receivedAt 
             FROM pending_sms_transactions 
             WHERE publicId = ? AND user_id = ?`,
            [publicId, userId]
        )
        return rows[0] || null
    },

    findByPublicIds: async (publicIds, userId) => {
        const [rows] = await pool.query(
            `SELECT publicId, sender, sms_content as smsContent, parsed_amount as parsedAmount, parsed_type as parsedType, merchant, status, created_at as createdAt, received_at as receivedAt
             FROM pending_sms_transactions
             WHERE publicId IN (?) AND user_id = ?`,
            [publicIds, userId]
        )
        return rows
    },

    // Moves a PENDING row to `status`. False if someone else got there first, so an SMS is booked once.
    claim: async (publicId, userId, status, connection = pool) => {
        const [result] = await connection.query(
            `UPDATE pending_sms_transactions SET status = ? WHERE publicId = ? AND user_id = ? AND status = 'PENDING'`,
            [status, publicId, userId]
        )
        return result.affectedRows === 1
    }
}

export default smsModel
