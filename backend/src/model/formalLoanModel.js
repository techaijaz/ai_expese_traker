import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'
import dayjs from 'dayjs'

const MONEY = ['principal', 'interestRate', 'emiAmount', 'totalRepayment', 'totalInterest', 'outstandingBalance']

/** A loan as the app sees it: numbers as numbers, the first EMI as a date, no row ids. */
export const publicLoan = (row) => {
    const { id: _id, userId: _u, isDeleted: _d, acc_publicId, acc_name, acc_gone, associatedAccountId, ...rest } = row
    for (const key of MONEY) rest[key] = Number(rest[key])
    rest.tenureMonths = Number(rest.tenureMonths)
    rest.startDate = dayjs(rest.startDate).format('YYYY-MM-DD')
    // Only the list carries these: the next EMI date and how many are still to pay
    if ('emisLeft' in rest) {
        rest.emisLeft = Number(rest.emisLeft)
        rest.nextDueDate = rest.nextDueDate ? dayjs(rest.nextDueDate).format('YYYY-MM-DD') : null
    }
    const account = acc_publicId ? { id: acc_publicId, name: acc_name, deleted: Boolean(Number(acc_gone)) } : associatedAccountId?.id ? associatedAccountId : null
    return { ...rest, associatedAccountId: account }
}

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
                    a.publicId as acc_publicId, a.name as acc_name, a.isDeleted as acc_gone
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
                      name: row.acc_name,
                      deleted: Boolean(Number(row.acc_gone))
                  }
                : null
        }
    },

    findAll: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT fl.*,
                    a.publicId as acc_publicId, a.name as acc_name, a.isDeleted as acc_gone,
                    (SELECT MIN(s.dueDate) FROM loan_schedules s WHERE s.loanId = fl.id AND s.status = 'PENDING') AS nextDueDate,
                    (SELECT COUNT(*) FROM loan_schedules s WHERE s.loanId = fl.id AND s.status = 'PENDING') AS emisLeft
             FROM formal_loans fl
             LEFT JOIN accounts a ON fl.associatedAccountId = a.id
             WHERE fl.userId = ? AND fl.isDeleted = FALSE
             ORDER BY fl.createdAt DESC`,
            [userId]
        )
        return rows.map(publicLoan)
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

    /**
 * A prepayment of a loan that still exists. It keeps no link to the loan, only the title it was recorded with,
 * so only one made after the loan was added is its own (a deleted loan of the same name left older ones behind).
 */
    isPrepayment: async (transaction, userId, connection = pool) => {
        if (transaction.type !== 'repayment') return false
        const [rows] = await connection.query(`SELECT 1 FROM formal_loans WHERE userId = ? AND isDeleted = 0 AND CONCAT('Prepayment - ', bankName) = ? AND createdAt <= ? LIMIT 1`, [
            userId,
            transaction.title,
            transaction.createdAt || new Date()
        ])
        return rows.length > 0
    },

    /** Gives back principal that a payment had taken off, which reopens a closed loan. */
    restoreBalanceInternal: async (id, userId, principalAmount, connection = pool) => {
        await connection.query(`UPDATE formal_loans SET outstandingBalance = outstandingBalance + ?, status = 'ACTIVE' WHERE id = ? AND userId = ?`, [
            principalAmount,
            id,
            userId
        ])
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
            await connection.query('UPDATE formal_loans SET status = \'CLOSED\', outstandingBalance = 0 WHERE id = ?', [id])
        }
    }
}

export default formalLoanModel
