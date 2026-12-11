import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const formalLoanModel = {
    create: async (loanData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...loanData, createdAt: now, updatedAt: now }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        const [result] = await connection.query(`INSERT INTO formal_loans (${columns.join(', ')}) VALUES (${placeholders})`, values)
        const createdLoan = { id: result.insertId, ...data }

        // Return nested associatedAccount if present
        if (createdLoan.associatedAccountId) {
            const [accRows] = await connection.query('SELECT publicId, name FROM accounts WHERE id = ?', [createdLoan.associatedAccountId])
            if (accRows[0]) {
                createdLoan.associatedAccountId = {
                    id: accRows[0].publicId,
                    name: accRows[0].name
                }
            }
        }

        return createdLoan
    },

    findByPublicIdInternal: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, userId, bankName, loanType, principal, interestRate, tenureMonths, startDate, emiAmount, totalRepayment, totalInterest, outstandingBalance, associatedAccountId, status, isDeleted, createdAt, updatedAt FROM formal_loans WHERE publicId = ? AND userId = ? AND isDeleted = FALSE',
            [publicId, userId]
        )
        return rows[0] || null
    },

    findById: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT fl.*,
                    a.publicId as acc_publicId, a.name as acc_name
             FROM formal_loans fl
             LEFT JOIN accounts a ON fl.associatedAccountId = a.id
             WHERE fl.publicId = ? AND fl.userId = ? AND fl.isDeleted = FALSE`,
            [publicId, userId]
        )
        const row = rows[0]
        if (!row) return null
        return {
            ...row,
            associatedAccountId: row.acc_publicId
                ? {
                      id: row.acc_publicId,
                      name: row.acc_name
                  }
                : null
        }
    },

    findAll: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT fl.*,
                    a.publicId as acc_publicId, a.name as acc_name
             FROM formal_loans fl
             LEFT JOIN accounts a ON fl.associatedAccountId = a.id
             WHERE fl.userId = ? AND fl.isDeleted = FALSE
             ORDER BY fl.createdAt DESC`,
            [userId]
        )
        return rows.map((row) => ({
            ...row,
            associatedAccountId: row.acc_publicId
                ? {
                      id: row.acc_publicId,
                      name: row.acc_name
                  }
                : null
        }))
    },

    findByIdInternal: async (id, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, userId, bankName, loanType, principal, interestRate, tenureMonths, startDate, emiAmount, totalRepayment, totalInterest, outstandingBalance, associatedAccountId, status, isDeleted, createdAt, updatedAt FROM formal_loans WHERE id = ? AND userId = ? AND isDeleted = FALSE',
            [id, userId]
        )
        return rows[0] || null
    },

    updateInternal: async (id, userId, updateData, connection = pool) => {
        const fields = Object.keys(updateData)
        if (fields.length === 0) return null

        const query = `UPDATE formal_loans SET ${fields.map((f) => `${f} = ?`).join(', ')} WHERE id = ? AND userId = ?`
        const params = [...Object.values(updateData), id, userId]

        await connection.query(query, params)
        return true
    },

    /** Whether a transaction is an EMI or a prepayment of a loan that still exists. */
    isPayment: async (transaction, userId, connection = pool) => {
        // A prepayment keeps no link to its loan, only the title it was recorded with
        const prepaymentTitle = transaction.type === 'repayment' ? transaction.title : null
        const [rows] = await connection.query(
            `SELECT 1 FROM formal_loans f
             LEFT JOIN loan_schedules s ON s.loanId = f.id AND s.transactionId = ?
             WHERE f.userId = ? AND f.isDeleted = 0 AND (s.id IS NOT NULL OR CONCAT('Prepayment - ', f.bankName) = ?)
             LIMIT 1`,
            [transaction.id, userId, prepaymentTitle]
        )
        return rows.length > 0
    },

    deleteInternal: async (id, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE formal_loans SET isDeleted = TRUE, updatedAt = ? WHERE id = ? AND userId = ?', [now, id, userId])
        return true
    },

    // Specific update for balance
    updateBalanceInternal: async (id, userId, principalAmount, connection = pool) => {
        const query = `
            UPDATE formal_loans 
            SET outstandingBalance = outstandingBalance - ? 
            WHERE id = ? AND userId = ?
        `
        await connection.query(query, [principalAmount, id, userId])

        // Check if closed
        const [rows] = await connection.query('SELECT outstandingBalance FROM formal_loans WHERE id = ?', [id])
        if (rows[0] && rows[0].outstandingBalance <= 0) {
            await connection.query("UPDATE formal_loans SET status = 'CLOSED', outstandingBalance = 0 WHERE id = ?", [id])
        }
    }
}

export default formalLoanModel
