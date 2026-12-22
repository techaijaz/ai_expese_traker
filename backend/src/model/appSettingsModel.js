import pool from '../config/database.js'

// Settings of the whole application, one row per name.
const appSettingsModel = {
    getMany: async (names) => {
        const [rows] = await pool.query('SELECT name, value FROM app_settings WHERE name IN (?)', [names])
        return Object.fromEntries(rows.map((row) => [row.name, row.value]))
    },

    set: async (name, value) => {
        await pool.query(
            'INSERT INTO app_settings (name, value, updatedAt) VALUES (?, ?, NOW()) ON DUPLICATE KEY UPDATE value = VALUES(value), updatedAt = NOW()',
            [name, value]
        )
    },

    remove: async (names) => {
        await pool.query('DELETE FROM app_settings WHERE name IN (?)', [names])
    }
}

export default appSettingsModel
