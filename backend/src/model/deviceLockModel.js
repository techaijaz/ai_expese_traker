import pool from '../config/database.js'

// One row per browser that has the app lock on. The row says whether that browser is unlocked right now, so the
// server, not the page, decides. A window of 0 idle seconds ("right away") still gets this many seconds to work in.
const MIN_WINDOW = 120
const WINDOW = `IF(idleSeconds > 0, idleSeconds, ${MIN_WINDOW})`

const deviceLockModel = {
    // Starts unlocked: the person has just proved who they are.
    create: async ({ userId, credentialId, publicKey, counter, transports, idleSeconds }) => {
        const [result] = await pool.query(
            `INSERT INTO device_locks (userId, credentialId, publicKey, counter, transports, idleSeconds, unlockedUntil, createdAt)
             VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL IF(? > 0, ?, ${MIN_WINDOW}) SECOND), NOW())`,
            [userId, credentialId, publicKey, counter, transports || null, idleSeconds, idleSeconds, idleSeconds]
        )
        return result.insertId
    },

    findById: async (id) => {
        const [rows] = await pool.query(
            `SELECT id, userId, credentialId, publicKey, counter, transports, idleSeconds,
                    (unlockedUntil IS NOT NULL AND unlockedUntil > NOW()) AS unlocked,
                    GREATEST(COALESCE(TIMESTAMPDIFF(SECOND, NOW(), unlockedUntil), 0), 0) AS secondsLeft,
                    ${WINDOW} AS windowSeconds
             FROM device_locks WHERE id = ?`,
            [id]
        )
        if (!rows[0]) return null
        const row = rows[0]
        return { ...row, unlocked: Boolean(row.unlocked), counter: Number(row.counter) }
    },

    unlock: (id, counter) => pool.query(`UPDATE device_locks SET counter = ?, unlockedUntil = DATE_ADD(NOW(), INTERVAL ${WINDOW} SECOND) WHERE id = ?`, [counter, id]),
    touch: (id) => pool.query(`UPDATE device_locks SET unlockedUntil = DATE_ADD(NOW(), INTERVAL ${WINDOW} SECOND) WHERE id = ? AND unlockedUntil > NOW()`, [id]),
    lock: (id) => pool.query('UPDATE device_locks SET unlockedUntil = NULL WHERE id = ?', [id]),
    setIdle: (id, idleSeconds) => pool.query(`UPDATE device_locks SET idleSeconds = ?, unlockedUntil = DATE_ADD(NOW(), INTERVAL ${WINDOW} SECOND) WHERE id = ? AND unlockedUntil > NOW()`, [idleSeconds, id]),
    remove: (id) => pool.query('DELETE FROM device_locks WHERE id = ?', [id]),
    removeByUser: (userId) => pool.query('DELETE FROM device_locks WHERE userId = ?', [userId])
}

export default deviceLockModel
