import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const settingsModel = {
    findByUserId: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT publicId, language, currency, dateFormat, decimalPlaces, theme, accentColor, fiscalYear, smsParseMode,
                    growthGoalPct, targetAmount, DATE_FORMAT(targetDate, '%Y-%m-%d') AS targetDate, createdAt, updatedAt
             FROM settings WHERE userId = ?`,
            [userId]
        )
        const settings = rows[0]
        if (!settings) return null
        // decimals arrive as text; an unset goal stays null
        for (const key of ['growthGoalPct', 'targetAmount']) settings[key] = settings[key] == null ? null : Number(settings[key])
        return settings
    },

    create: async (userId, connection = pool) => {
        const now = new Date()
        const data = {
            publicId: uuidv4(),
            userId,
            language: 'en',
            currency: 'INR',
            dateFormat: 'DD/MM/YYYY',
            decimalPlaces: 2,
            theme: 'dark',
            accentColor: 'lightblue',
            fiscalYear: 'APR-MAR',
            smsParseMode: 'regex',
            createdAt: now,
            updatedAt: now
        }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        const [result] = await connection.query(`INSERT INTO settings (${columns.join(', ')}) VALUES (${placeholders})`, values)
        return { id: result.insertId, ...data }
    },

    update: async (userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), userId]

        await connection.query(`UPDATE settings SET ${setClause} WHERE userId = ?`, values)

        return settingsModel.findByUserId(userId, connection)
    }
}

export default settingsModel
