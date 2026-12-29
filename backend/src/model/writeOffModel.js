import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

// Money a person owed (or was owed) that was closed without any account moving.
// `amount` is what was added to the person's balance, so adding it back undoes the write-off.
const writeOffModel = {
    create: async ({ userId, partyId, amount, date, reason }, connection = pool) => {
        const publicId = uuidv4()
        await connection.query(
            'INSERT INTO party_write_offs (publicId, userId, partyId, amount, date, reason, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [publicId, userId, partyId, amount, date, reason || null, new Date()]
        )
        return publicId
    },

    findByParty: async (partyId, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT publicId, amount, DATE_FORMAT(date, \'%Y-%m-%d\') AS date, reason, createdAt FROM party_write_offs WHERE partyId = ? AND userId = ? ORDER BY date DESC, id DESC',
            [partyId, userId]
        )
        return rows
    },

    findForUpdate: async (publicId, partyId, userId, connection) => {
        const [rows] = await connection.query('SELECT id, amount FROM party_write_offs WHERE publicId = ? AND partyId = ? AND userId = ? FOR UPDATE', [publicId, partyId, userId])
        return rows[0] || null
    },

    delete: async (id, connection = pool) => {
        await connection.query('DELETE FROM party_write_offs WHERE id = ?', [id])
    }
}

export default writeOffModel
