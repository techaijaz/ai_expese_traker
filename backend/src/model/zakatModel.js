import { v4 as uuidv4 } from 'uuid'
import pool from '../config/database.js'

const RULES = ['silverPrice', 'goldPrice', 'nisabBasis', 'debtMode', 'hijriMonth', 'hijriDay']
const num = (v) => (v === null || v === undefined ? null : Number(v))

const zakatModel = {
    getRules: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT silverPrice, goldPrice, nisabBasis, debtMode, hijriMonth, hijriDay, counted FROM zakat_settings WHERE userId = ?`,
            [userId]
        )
        const r = rows[0]
        if (!r) return { silverPrice: null, goldPrice: null, nisabBasis: 'silver', debtMode: 'dues_year', hijriMonth: 9, hijriDay: 1, counted: {} }
        let counted = {}
        try {
            counted = JSON.parse(r.counted) || {}
        } catch {
            counted = {}
        }
        return { ...r, silverPrice: num(r.silverPrice), goldPrice: num(r.goldPrice), counted }
    },

    /** Saves only the keys given; `counted` is merged into what is already saved. */
    saveRules: async (userId, patch, connection = pool) => {
        const now = await zakatModel.getRules(userId, connection)
        const next = { ...now }
        RULES.forEach((k) => {
            if (patch[k] !== undefined) next[k] = patch[k]
        })
        if (patch.counted) next.counted = { ...now.counted, ...patch.counted }
        await connection.query(
            `INSERT INTO zakat_settings (userId, silverPrice, goldPrice, nisabBasis, debtMode, hijriMonth, hijriDay, counted)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE silverPrice = VALUES(silverPrice), goldPrice = VALUES(goldPrice), nisabBasis = VALUES(nisabBasis),
               debtMode = VALUES(debtMode), hijriMonth = VALUES(hijriMonth), hijriDay = VALUES(hijriDay), counted = VALUES(counted)`,
            [userId, next.silverPrice, next.goldPrice, next.nisabBasis, next.debtMode, next.hijriMonth, next.hijriDay, JSON.stringify(next.counted)]
        )
        return next
    },

    /** Unpaid instalments of live loans due up to `until`, overdue ones included. */
    instalmentsDueBy: async (userId, until, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT COALESCE(SUM(ls.emiAmount), 0) AS total
             FROM loan_schedules ls JOIN formal_loans fl ON ls.loanId = fl.id
             WHERE ls.userId = ? AND fl.isDeleted = 0 AND fl.status = 'ACTIVE' AND ls.status = 'PENDING' AND ls.dueDate <= ?`,
            [userId, until]
        )
        return Number(rows[0].total)
    },

    addPayment: async (userId, { paidOn, amount, recipient, note, transactionId, forHijriYear }, connection = pool) => {
        const publicId = uuidv4()
        await connection.query(
            'INSERT INTO zakat_payments (publicId, userId, transactionId, forHijriYear, paidOn, amount, recipient, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [publicId, userId, transactionId, forHijriYear, paidOn, amount, recipient || null, note || null]
        )
        return publicId
    },

    /** Read through the expense, so changing or deleting it on the Transactions page is seen here too. */
    findPayments: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT zp.publicId AS id, DATE_FORMAT(t.date, '%Y-%m-%d') AS paidOn, t.amount, zp.recipient, zp.note, zp.forHijriYear, a.name AS accountName, a.isDeleted AS accountGone
             FROM zakat_payments zp
             JOIN transactions t ON t.id = zp.transactionId AND t.isDeleted = 0
             LEFT JOIN accounts a ON a.id = t.accountId
             WHERE zp.userId = ? AND zp.isDeleted = 0 ORDER BY t.date DESC, zp.id DESC LIMIT 200`,
            [userId]
        )
        return rows.map(({ accountGone, ...r }) => ({ ...r, amount: Number(r.amount), accountDeleted: Boolean(Number(accountGone)) }))
    },

    findPaymentInternal: async (userId, publicId, connection = pool) => {
        const [rows] = await connection.query('SELECT id, transactionId FROM zakat_payments WHERE publicId = ? AND userId = ? AND isDeleted = 0', [publicId, userId])
        return rows[0] || null
    },

    deletePayment: async (userId, publicId, connection = pool) => {
        await connection.query('UPDATE zakat_payments SET isDeleted = 1 WHERE publicId = ? AND userId = ?', [publicId, userId])
    }
}

export default zakatModel
