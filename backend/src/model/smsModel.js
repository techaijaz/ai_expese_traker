import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const smsModel = {
    create: async (smsData) => {
        const publicId = uuidv4()
        const { userId, sender, smsContent, parsedAmount, parsedType, merchant, matchedAccountId } = smsData

        const [result] = await pool.query(
            `INSERT INTO pending_sms_transactions (publicId, user_id, sender, sms_content, parsed_amount, parsed_type, merchant, matched_account_id, status) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
            [publicId, userId, sender, smsContent, parsedAmount, parsedType, merchant, matchedAccountId]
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

    // The same SMS sent again within two minutes (a phone retry) while the first still waits.
    hasRecentDuplicate: async (userId, smsContent) => {
        const [rows] = await pool.query(
            `SELECT 1 FROM pending_sms_transactions
             WHERE user_id = ? AND sms_content = ? AND status = 'PENDING' AND created_at > NOW() - INTERVAL 2 MINUTE LIMIT 1`,
            [userId, smsContent]
        )
        return rows.length === 1
    },

    findById: async (publicId, userId) => {
        const [rows] = await pool.query(
            `SELECT id, publicId, user_id as userId, sender, sms_content as smsContent, parsed_amount as parsedAmount, parsed_type as parsedType, merchant, matched_account_id as matchedAccountId, status, created_at as createdAt 
             FROM pending_sms_transactions 
             WHERE publicId = ? AND user_id = ?`,
            [publicId, userId]
        )
        return rows[0] || null
    },

    findByPublicIds: async (publicIds, userId) => {
        const [rows] = await pool.query(
            `SELECT publicId, sender, sms_content as smsContent, parsed_amount as parsedAmount, parsed_type as parsedType, merchant, status, created_at as createdAt
             FROM pending_sms_transactions
             WHERE publicId IN (?) AND user_id = ?`,
            [publicIds, userId]
        )
        return rows
    },

    // Moves a PENDING row to `status`. False if someone else got there first, so an SMS is booked once.
    claim: async (publicId, userId, status) => {
        const [result] = await pool.query(
            `UPDATE pending_sms_transactions SET status = ? WHERE publicId = ? AND user_id = ? AND status = 'PENDING'`,
            [status, publicId, userId]
        )
        return result.affectedRows === 1
    },

    updateStatus: async (publicId, userId, status) => {
        await pool.query(
            `UPDATE pending_sms_transactions SET status = ? WHERE publicId = ? AND user_id = ?`,
            [status, publicId, userId]
        )
        return true
    }
}

export default smsModel
