import pool from '../config/database.js'

export default {
    getStats: async () => {
        const [[{ totalUsers }]] = await pool.query('SELECT COUNT(*) as totalUsers FROM users')
        const [trendRows] = await pool.query(`
            SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') as id, COUNT(*) as count 
            FROM users 
            WHERE createdAt >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) 
            GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d') 
            ORDER BY id ASC
        `)

        return {
            totalUsers,
            registrationTrend: trendRows,
            usersByCountry: [{ id: 'Unknown Sector', count: totalUsers }]
        }
    },

    getUsers: async ({ page = 1, limit = 10, search = '' }) => {
        const offset = (page - 1) * limit
        let query = 'SELECT id, publicId, firstName, lastName, email, role, isBlocked, isAccountConfirmed as isVerified, createdAt, lastLoginAt, avatar FROM users WHERE isDeleted = 0'
        let countQuery = 'SELECT COUNT(*) as total FROM users WHERE isDeleted = 0'
        let queryParams = []

        if (search) {
            query += ' AND (firstName LIKE ? OR lastName LIKE ? OR email LIKE ?)'
            countQuery += ' AND (firstName LIKE ? OR lastName LIKE ? OR email LIKE ?)'
            const searchTerm = `%${search}%`
            queryParams.push(searchTerm, searchTerm, searchTerm)
        }

        query += ' ORDER BY createdAt DESC LIMIT ? OFFSET ?'
        queryParams.push(limit, offset)

        const [users] = await pool.query(query, queryParams)
        const [[{ total }]] = await pool.query(countQuery, search ? queryParams.slice(0, 3) : [])

        return {
            users,
            totalPages: Math.ceil(total / limit),
            total
        }
    },

    getUserDetails: async (userId) => {
        const [[user]] = await pool.query('SELECT id, publicId, firstName, lastName, email, role, isBlocked, isAccountConfirmed as isVerified, createdAt, lastLoginAt, avatar FROM users WHERE id = ? AND isDeleted = 0', [userId])
        
        if (!user) return null

        const [[{ totalTransactions }]] = await pool.query('SELECT COUNT(*) as totalTransactions FROM transactions WHERE userId = ? AND isDeleted = 0', [userId])
        
        const [accounts] = await pool.query('SELECT publicId, name, balance, type FROM accounts WHERE userId = ? AND isDeleted = 0', [userId])
        
        let totalBalance = 0
        let assets = 0
        let liabilities = 0
        
        accounts.forEach(acc => {
            const bal = parseFloat(acc.balance) || 0
            totalBalance += bal
            if (bal > 0) assets += bal
            if (bal < 0) liabilities += Math.abs(bal)
        })

        return {
            ...user,
            stats: {
                totalTransactions,
                totalAccounts: accounts.length,
                totalBalance,
                assets,
                liabilities,
                netWorth: totalBalance
            },
            accounts
        }
    },

    updateUserRole: async (userId, newRole) => {
        const [result] = await pool.query('UPDATE users SET role = ? WHERE id = ?', [newRole, userId])
        return result.affectedRows > 0
    },

    updateUserBlockStatus: async (userId, isBlocked) => {
        const [result] = await pool.query('UPDATE users SET isBlocked = ? WHERE id = ?', [isBlocked ? 1 : 0, userId])
        return result.affectedRows > 0
    },

    deleteUser: async (userId) => {
        const [result] = await pool.query('UPDATE users SET isDeleted = 1 WHERE id = ?', [userId])
        return result.affectedRows > 0
    }
}
