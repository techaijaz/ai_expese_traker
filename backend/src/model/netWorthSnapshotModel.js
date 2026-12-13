import pool from '../config/database.js'

const PARTS = ['liquidAssets', 'investments', 'physicalAssets', 'receivables', 'formalLoans', 'creditCardDebt', 'overdrawn', 'informalDebt']

const netWorthSnapshotModel = {
    /** Saves this month's figures; saving again in the same month replaces them. */
    upsert: async (userId, month, netWorth, parts, connection = pool) => {
        const values = PARTS.map((k) => Number(parts[k]) || 0)
        const update = PARTS.concat('netWorth').map((k) => `${k} = VALUES(${k})`).join(', ')
        await connection.query(
            `INSERT INTO net_worth_snapshots (userId, month, netWorth, ${PARTS.join(', ')})
             VALUES (?, ?, ?, ${PARTS.map(() => '?').join(', ')})
             ON DUPLICATE KEY UPDATE ${update}`,
            [userId, month, netWorth, ...values]
        )
    },

    /** The latest `limit` months, oldest first. Money comes back as numbers. */
    findByUser: async (userId, limit = 24, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT * FROM (
                SELECT DATE_FORMAT(month, '%Y-%m-%d') AS month, netWorth, ${PARTS.join(', ')}
                FROM net_worth_snapshots WHERE userId = ? ORDER BY month DESC LIMIT ?
             ) latest ORDER BY month ASC`,
            [userId, limit]
        )
        return rows.map((r) => ({ ...r, ...Object.fromEntries(['netWorth', ...PARTS].map((k) => [k, Number(r[k])])) }))
    },

    /** People who have no figures saved for this month yet. */
    userIdsMissing: async (month, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT u.id FROM users u
             LEFT JOIN net_worth_snapshots s ON s.userId = u.id AND s.month = ?
             WHERE s.id IS NULL`,
            [month]
        )
        return rows.map((r) => r.id)
    },

    allUserIds: async (connection = pool) => {
        const [rows] = await connection.query('SELECT id FROM users')
        return rows.map((r) => r.id)
    }
}

export default netWorthSnapshotModel
