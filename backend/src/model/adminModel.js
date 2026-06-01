import pool from '../config/database.js'

export default {
    getStats: async () => {
        const [[{ totalUsers }]] = await pool.query('SELECT COUNT(*) as totalUsers FROM users')
        const [[{ proUsers }]] = await pool.query("SELECT COUNT(*) as proUsers FROM users WHERE plan = 'pro'")
        const [trendRows] = await pool.query(`
            SELECT DATE_FORMAT(createdAt, '%Y-%m-%d') as id, COUNT(*) as count 
            FROM users 
            WHERE createdAt >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) 
            GROUP BY DATE_FORMAT(createdAt, '%Y-%m-%d') 
            ORDER BY id ASC
        `)

        return {
            totalUsers,
            proUsers,
            totalRevenue: proUsers * 99, // Mocked revenue
            activePayments: 0, // Mocked
            registrationTrend: trendRows,
            usersByCountry: [{ id: 'Unknown Sector', count: totalUsers }]
        }
    },

    getUsers: async ({ page = 1, limit = 10, search = '' }) => {
        const offset = (page - 1) * limit
        let query = 'SELECT id, publicId, firstName, lastName, email, role, isBlocked, plan, isAccountConfirmed as isVerified, createdAt, lastLoginAt, avatar FROM users WHERE isDeleted = 0'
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
        const [[user]] = await pool.query('SELECT id, publicId, firstName, lastName, email, role, isBlocked, plan, isAccountConfirmed as isVerified, createdAt, lastLoginAt, avatar FROM users WHERE id = ? AND isDeleted = 0', [userId])
        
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
                netWorth: totalBalance // Net worth is the total balance
            },
            accounts
        }
    },

    getPendingPayments: async () => {
        const query = `
            SELECT 
                p.id, p.amount, p.plan, p.period, p.transactionId, p.evidence, p.status, p.createdAt,
                u.id as userId, u.firstName, u.lastName, u.email 
            FROM manual_payments p 
            JOIN users u ON p.userId = u.id 
            WHERE p.status = 'pending'
            ORDER BY p.createdAt DESC
        `
        const [rows] = await pool.query(query)
        
        return rows.map(row => ({
            id: row.id,
            amount: row.amount,
            plan: row.plan,
            period: row.period,
            transactionId: row.transactionId,
            evidence: row.evidence,
            status: row.status,
            createdAt: row.createdAt,
            userId: {
                id: row.userId,
                firstName: row.firstName,
                lastName: row.lastName,
                email: row.email
            }
        }))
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
    },

    verifyPayment: async (paymentId, status, rejectionReason) => {
        const connection = await pool.getConnection()
        try {
            await connection.beginTransaction()

            // Update payment status
            await connection.query(
                'UPDATE manual_payments SET status = ?, rejectionReason = ? WHERE id = ?',
                [status, rejectionReason || null, paymentId]
            )

            if (status === 'approved') {
                // Get the user and plan info
                const [[payment]] = await connection.query('SELECT userId, plan FROM manual_payments WHERE id = ?', [paymentId])
                if (payment) {
                    // Update user's plan to pro
                    await connection.query('UPDATE users SET plan = ? WHERE id = ?', [payment.plan, payment.userId])
                }
            }

            await connection.commit()
            return true
        } catch (error) {
            await connection.rollback()
            throw error
        } finally {
            connection.release()
        }
    },

    getSystemSettings: async () => {
        const [rows] = await pool.query('SELECT setting_key, setting_value FROM system_settings')
        const settings = {}
        rows.forEach(row => {
            let val = row.setting_value
            if (typeof val === 'string') {
                try { val = JSON.parse(val) } catch(e) {}
            }
            settings[row.setting_key] = val
        })
        return settings
    },

    updateSystemSettings: async (settings) => {
        const connection = await pool.getConnection()
        try {
            await connection.beginTransaction()
            for (const [key, value] of Object.entries(settings)) {
                await connection.query(
                    'INSERT INTO system_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = ?',
                    [key, JSON.stringify(value), JSON.stringify(value)]
                )
            }
            await connection.commit()
            return true
        } catch (error) {
            await connection.rollback()
            throw error
        } finally {
            connection.release()
        }
    }
}
