import pool from '../config/database.js'

export default {
    submitManualPayment: async (userId, data) => {
        const { plan, period, transactionId, evidence } = data
        let amount = 0
        if (plan === 'pro' && period === 'monthly') amount = 9.99
        if (plan === 'pro' && period === 'yearly') amount = 99.99

        const [result] = await pool.query(
            'INSERT INTO manual_payments (userId, amount, plan, period, transactionId, evidence) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, amount, plan, period, transactionId, evidence]
        )
        return result.insertId
    }
}
