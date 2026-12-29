import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'
import dayjs from 'dayjs'

/** An installment as the app sees it: numbers as numbers, dates as dates, no row ids. */
export const publicInstallment = (row) => ({
    publicId: row.publicId,
    installmentNo: Number(row.installmentNo),
    dueDate: dayjs(row.dueDate).format('YYYY-MM-DD'),
    emiAmount: Number(row.emiAmount),
    principalComponent: Number(row.principalComponent),
    interestComponent: Number(row.interestComponent),
    remainingBalance: Number(row.remainingBalance),
    status: row.status,
    paidAt: row.paidAt,
    // Paid before the loan was added here: nothing was taken from an account
    paidBefore: row.status === 'PAID' && !row.transactionId,
    transaction: row.t_publicId ? { id: row.t_publicId } : null
})

const loanScheduleModel = {
    bulkCreate: async (loanId, userId, schedule, connection = pool) => {
        if (!schedule || schedule.length === 0) return []

        const query = `
            INSERT INTO loan_schedules (
                publicId, userId, loanId, installmentNo, dueDate, emiAmount, 
                principalComponent, interestComponent, remainingBalance, status, createdAt, updatedAt
            ) VALUES ?
        `
        const now = new Date()
        const values = schedule.map((item) => [
            uuidv4(),
            userId,
            loanId,
            item.installmentNo,
            item.dueDate,
            item.emiAmount,
            item.principalComponent,
            item.interestComponent,
            item.remainingBalance,
            item.status || 'PENDING',
            now,
            now
        ])

        await connection.query(query, [values])
        return values
    },

    findById: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT ls.*,
                    fl.publicId as fl_publicId, fl.bankName as fl_bankName,
                    t.publicId as t_publicId
             FROM loan_schedules ls
             JOIN formal_loans fl ON ls.loanId = fl.id
             LEFT JOIN transactions t ON ls.transactionId = t.id
             WHERE ls.publicId = ? AND ls.userId = ?`,
            [publicId, userId]
        )
        const schedule = rows[0]
        if (!schedule) return null
        return {
            ...schedule,
            loan: {
                id: schedule.fl_publicId,
                bankName: schedule.fl_bankName
            },
            transaction: schedule.t_publicId
                ? {
                      id: schedule.t_publicId
                  }
                : null
        }
    },

    findByPublicIdInternal: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query('SELECT id FROM loan_schedules WHERE publicId = ? AND userId = ?', [publicId, userId])
        return rows[0] || null
    },

    findByIdInternal: async (id, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, userId, loanId, installmentNo, dueDate, emiAmount, principalComponent, interestComponent, remainingBalance, status, paidAt, transactionId, createdAt, updatedAt FROM loan_schedules WHERE id = ? AND userId = ?',
            [id, userId]
        )
        return rows[0] || null
    },

    findByLoanIdInternal: async (loanId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT ls.*,
                    fl.publicId as fl_publicId, fl.bankName as fl_bankName,
                    t.publicId as t_publicId
             FROM loan_schedules ls
             JOIN formal_loans fl ON ls.loanId = fl.id
             LEFT JOIN transactions t ON ls.transactionId = t.id
             WHERE ls.loanId = ? AND ls.userId = ? 
             ORDER BY ls.installmentNo ASC`,
            [loanId, userId]
        )
        return rows.map((row) => ({
            ...row,
            loan: {
                id: row.fl_publicId,
                bankName: row.fl_bankName
            },
            transaction: row.t_publicId
                ? {
                      id: row.t_publicId
                  }
                : null
        }))
    },

    updateInternal: async (id, userId, updateData, connection = pool) => {
        const fields = Object.keys(updateData)
        if (fields.length === 0) return null

        const query = `UPDATE loan_schedules SET ${fields.map((f) => `${f} = ?`).join(', ')} WHERE id = ? AND userId = ?`
        const params = [...Object.values(updateData), id, userId]

        await connection.query(query, params)
        return true
    },

    deleteFutureSchedulesInternal: async (loanId, userId, fromInstallmentNo, connection = pool) => {
        await connection.query('DELETE FROM loan_schedules WHERE loanId = ? AND userId = ? AND installmentNo >= ? AND status = \'PENDING\'', [
            loanId,
            userId,
            fromInstallmentNo
        ])
    },

    findNextPendingInternal: async (loanId, userId) => {
        const [rows] = await pool.query(
            `SELECT ls.*,
                    fl.publicId as fl_publicId, fl.bankName as fl_bankName,
                    t.publicId as t_publicId
             FROM loan_schedules ls
             JOIN formal_loans fl ON ls.loanId = fl.id
             LEFT JOIN transactions t ON ls.transactionId = t.id
             WHERE ls.loanId = ? AND ls.userId = ? AND ls.status = 'PENDING' 
             ORDER BY ls.installmentNo ASC LIMIT 1`,
            [loanId, userId]
        )
        const schedule = rows[0]
        if (!schedule) return null
        return {
            ...schedule,
            loan: {
                id: schedule.fl_publicId,
                bankName: schedule.fl_bankName
            },
            transaction: schedule.t_publicId
                ? {
                      id: schedule.t_publicId
                  }
                : null
        }
    },

    /** The instalment a transaction paid, if its loan still exists. */
    findByTransactionIdInternal: async (transactionId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT s.id, s.loanId, s.installmentNo, s.principalComponent
             FROM loan_schedules s
             JOIN formal_loans f ON f.id = s.loanId
             WHERE s.transactionId = ? AND s.userId = ? AND f.isDeleted = 0
             LIMIT 1`,
            [transactionId, userId]
        )
        return rows[0] || null
    },

    markAsPendingInternal: async (id, userId, connection = pool) => {
        await connection.query(`UPDATE loan_schedules SET status = 'PENDING', transactionId = NULL, paidAt = NULL WHERE id = ? AND userId = ?`, [id, userId])
    },

    markAsPaidInternal: async (id, userId, transactionId, paidAt = new Date(), connection = pool) => {
        await connection.query('UPDATE loan_schedules SET status = \'PAID\', transactionId = ?, paidAt = ? WHERE id = ? AND userId = ?', [
            transactionId,
            paidAt,
            id,
            userId
        ])
    }
}

export default loanScheduleModel
