import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const userModel = {
    findByEmail: async (email) => {
        const [rows] = await pool.query(
            'SELECT id, publicId, firstName, lastName, email, phoneNumber, password, country, timezone, role, preferences, onboardingDone, setBasicDetails, isAccountConfirmed, accountConfirmationToken, accountConfirmationCode, passwordResetToken, passwordResetExpiry, refreshToken, consent, lastLoginAt, googleId, avatar, hasPassword, createdAt, updatedAt FROM users WHERE email = ?',
            [email]
        )
        const user = rows[0]
        if (!user) return null
        return user
    },

    findById: async (id) => {
        const [rows] = await pool.query(
            'SELECT id, publicId, firstName, lastName, email, phoneNumber, password, country, timezone, role, preferences, onboardingDone, setBasicDetails, isAccountConfirmed, accountConfirmationToken, accountConfirmationCode, passwordResetToken, passwordResetExpiry, refreshToken, consent, lastLoginAt, googleId, avatar, hasPassword, createdAt, updatedAt FROM users WHERE id = ?',
            [id]
        )
        const user = rows[0]
        if (!user) return null
        return user
    },

    findByPublicId: async (publicId) => {
        const [rows] = await pool.query(
            'SELECT id, publicId, firstName, lastName, email, phoneNumber, password, country, timezone, role, preferences, onboardingDone, setBasicDetails, isAccountConfirmed, accountConfirmationToken, accountConfirmationCode, passwordResetToken, passwordResetExpiry, refreshToken, consent, lastLoginAt, googleId, avatar, hasPassword, createdAt, updatedAt FROM users WHERE publicId = ?',
            [publicId]
        )
        const user = rows[0]
        if (!user) return null
        return user
    },

    create: async (userData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...userData, createdAt: now, updatedAt: now }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        const [result] = await connection.query(`INSERT INTO users (${columns.join(', ')}) VALUES (${placeholders})`, values)
        return { id: result.insertId, ...data }
    },

    findByConfirmationTokenAndCode: async (token, code) => {
        const [rows] = await pool.query(
            'SELECT id, publicId, firstName, lastName, email, phoneNumber, password, country, timezone, role, preferences, onboardingDone, setBasicDetails, isAccountConfirmed, accountConfirmationToken, accountConfirmationCode, passwordResetToken, passwordResetExpiry, refreshToken, consent, lastLoginAt, googleId, avatar, hasPassword, createdAt, updatedAt FROM users WHERE accountConfirmationToken = ? AND accountConfirmationCode = ?',
            [token, code]
        )
        return rows[0] || null
    },

    findByPasswordResetToken: async (token) => {
        const [rows] = await pool.query(
            'SELECT id, publicId, firstName, lastName, email, phoneNumber, password, country, timezone, role, preferences, onboardingDone, setBasicDetails, isAccountConfirmed, accountConfirmationToken, accountConfirmationCode, passwordResetToken, passwordResetExpiry, refreshToken, consent, lastLoginAt, googleId, avatar, hasPassword, createdAt, updatedAt FROM users WHERE passwordResetToken = ?',
            [token]
        )
        return rows[0] || null
    },

    update: async (id, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), id]

        await connection.query(`UPDATE users SET ${setClause} WHERE id = ?`, values)
        return { id, ...data }
    },

    /** Locks the user row until the transaction ends, so two onboarding requests cannot both run. */
    lockOnboarding: async (id, connection) => {
        const [rows] = await connection.query('SELECT onboardingDone FROM users WHERE id = ? FOR UPDATE', [id])
        return Number(rows[0]?.onboardingDone) === 1
    },

    findByRefreshToken: async (token) => {
        const [rows] = await pool.query(
            'SELECT id, publicId, firstName, lastName, email, phoneNumber, password, country, timezone, role, preferences, onboardingDone, setBasicDetails, isAccountConfirmed, accountConfirmationToken, accountConfirmationCode, passwordResetToken, passwordResetExpiry, refreshToken, consent, lastLoginAt, googleId, avatar, hasPassword, createdAt, updatedAt FROM users WHERE refreshToken = ?',
            [token]
        )
        return rows[0] || null
    },

    clearRefreshToken: async (token) => {
        await pool.query('UPDATE users SET refreshToken = NULL WHERE refreshToken = ?', [token])
    }
}

export default userModel
