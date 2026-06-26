import pool from '../config/database.js'
import dayjs from 'dayjs'

const aiUsageModel = {
    getTodayUsage: async (userId) => {
        const todayStr = dayjs().format('YYYY-MM-DD')
        const [rows] = await pool.query(
            'SELECT request_count FROM user_ai_usage WHERE user_id = ? AND usage_date = ?',
            [userId, todayStr]
        )
        if (rows.length === 0) return 0
        return rows[0].request_count
    },

    incrementUsage: async (userId) => {
        const todayStr = dayjs().format('YYYY-MM-DD')
        await pool.query(
            `INSERT INTO user_ai_usage (user_id, usage_date, request_count) 
             VALUES (?, ?, 1) 
             ON DUPLICATE KEY UPDATE request_count = request_count + 1`,
            [userId, todayStr]
        )
    }
}

export default aiUsageModel
