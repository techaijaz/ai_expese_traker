import pool from '../config/database.js'
import { v4 as uuidv4 } from 'uuid'

const loanModel = {
    create: async (loanData, connection = pool) => {
        const publicId = uuidv4()
        const now = new Date()
        const data = { publicId, ...loanData, createdAt: now, updatedAt: now }

        const columns = Object.keys(data)
        const values = Object.values(data)
        const placeholders = columns.map(() => '?').join(', ')

        await connection.query(`INSERT INTO loans (${columns.join(', ')}) VALUES (${placeholders})`, values)
        const { id: _, userId: __, ...cleanData } = data
        return cleanData
    },

    findByPublicIdInternal: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, userId, partyId, accountId, transactionId, amount, type, status, date, dueDate, interestRate, createdAt, updatedAt FROM loans WHERE publicId = ? AND userId = ? AND isDeleted = 0',
            [publicId, userId]
        )
        return rows[0] || null
    },

    findById: async (publicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT l.publicId, l.userId, l.amount, l.type, l.status, l.date, l.dueDate, l.interestRate, l.createdAt, l.updatedAt,
                    p.publicId as party_publicId, p.name as party_name,
                    a.publicId as acc_publicId, a.name as acc_name,
                    t.publicId as trans_publicId
             FROM loans l
             LEFT JOIN parties p ON l.partyId = p.id
             LEFT JOIN accounts a ON l.accountId = a.id
             LEFT JOIN transactions t ON l.transactionId = t.id
             WHERE l.publicId = ? AND l.userId = ? AND l.isDeleted = 0`,
            [publicId, userId]
        )
        const row = rows[0]
        if (!row) return null
        const { userId: _, party_publicId, party_name, acc_publicId, acc_name, trans_publicId, ...cleanRow } = row
        return {
            ...cleanRow,
            party: party_publicId
                ? {
                      publicId: party_publicId,
                      name: party_name
                  }
                : null,
            account: acc_publicId
                ? {
                      publicId: acc_publicId,
                      name: acc_name
                  }
                : null,
            transaction: trans_publicId
                ? {
                      publicId: trans_publicId
                  }
                : null
        }
    },

    findByIdInternal: async (id, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, userId, partyId, accountId, transactionId, amount, type, status, date, dueDate, interestRate, createdAt, updatedAt FROM loans WHERE id = ? AND userId = ? AND isDeleted = 0',
            [id, userId]
        )
        return rows[0] || null
    },

    findByTransactionIdInternal: async (transactionId, userId, connection = pool) => {
        const [rows] = await connection.query(
            'SELECT id, publicId, userId, partyId, accountId, transactionId, amount, type, status, date, dueDate, interestRate, createdAt, updatedAt FROM loans WHERE transactionId = ? AND userId = ? AND isDeleted = 0',
            [transactionId, userId]
        )
        return rows[0] || null
    },

    findByTransactionId: async (transactionPublicId, userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT l.publicId, l.amount, l.type, l.status, l.date, l.dueDate, l.interestRate, l.createdAt, l.updatedAt
              FROM loans l
              JOIN transactions t ON l.transactionId = t.id
              WHERE t.publicId = ? AND l.userId = ? AND l.isDeleted = 0`,
            [transactionPublicId, userId]
        )
        return rows[0] || null
    },

    update: async (publicId, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), publicId, userId]

        const [result] = await connection.query(`UPDATE loans SET ${setClause} WHERE publicId = ? AND userId = ? AND isDeleted = 0`, values)
        if (result.affectedRows === 0) return null
        return loanModel.findById(publicId, userId, connection)
    },

    updateInternal: async (id, userId, updateData, connection = pool) => {
        const now = new Date()
        const data = { ...updateData, updatedAt: now }

        const setClause = Object.keys(data)
            .map((key) => `${key} = ?`)
            .join(', ')
        const values = [...Object.values(data), id, userId]

        await connection.query(`UPDATE loans SET ${setClause} WHERE id = ? AND userId = ? AND isDeleted = 0`, values)
        return true
    },

    delete: async (publicId, userId, connection = pool) => {
        const now = new Date()
        const [result] = await connection.query('UPDATE loans SET isDeleted = 1, updatedAt = ? WHERE publicId = ? AND userId = ?', [
            now,
            publicId,
            userId
        ])
        return result.affectedRows > 0
    },

    deleteInternal: async (id, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE loans SET isDeleted = 1, updatedAt = ? WHERE id = ? AND userId = ?', [now, id, userId])
        return true
    },

    deleteByTransactionIdInternal: async (transactionId, userId, connection = pool) => {
        const now = new Date()
        await connection.query('UPDATE loans SET isDeleted = 1, updatedAt = ? WHERE transactionId = ? AND userId = ?', [now, transactionId, userId])
        return true
    },

    deleteByTransactionId: async (transactionPublicId, userId, connection = pool) => {
        const [rows] = await connection.query('SELECT id FROM transactions WHERE publicId = ? AND userId = ?', [transactionPublicId, userId])
        const transaction = rows[0]
        if (transaction) {
            await loanModel.deleteByTransactionIdInternal(transaction.id, userId, connection)
            return true
        }
        return false
    },

    findAll: async (userId, connection = pool) => {
        const [rows] = await connection.query(
            `SELECT l.publicId, l.amount, l.type, l.date, l.interestRate, l.dueDate, l.status, l.createdAt, l.updatedAt,
                    p.publicId as party_publicId, p.name as party_name, p.relation as party_relation, p.netDebt as party_netDebt,
                    a.publicId as acc_publicId, a.name as acc_name, a.type as acc_type,
                    t.publicId as trans_publicId
             FROM loans l
             LEFT JOIN parties p ON l.partyId = p.id
             LEFT JOIN accounts a ON l.accountId = a.id
             LEFT JOIN transactions t ON l.transactionId = t.id
             WHERE l.userId = ? AND l.isDeleted = 0
             ORDER BY l.createdAt DESC`,
            [userId]
        )
        return rows.map((row) => {
            const { party_publicId, party_name, party_relation, party_netDebt, acc_publicId, acc_name, acc_type, trans_publicId, ...cleanRow } = row
            return {
                ...cleanRow,
                party: party_publicId
                    ? {
                          publicId: party_publicId,
                          name: party_name,
                          relation: party_relation,
                          netDebt: party_netDebt
                      }
                    : null,
                account: acc_publicId
                    ? {
                          publicId: acc_publicId,
                          name: acc_name,
                          type: acc_type
                      }
                    : null,
                transaction: trans_publicId
                    ? {
                          publicId: trans_publicId
                      }
                    : null
            }
        })
    },

    countAll: async (userId, connection = pool) => {
        const [rows] = await connection.query('SELECT COUNT(*) as count FROM loans WHERE userId = ? AND isDeleted = 0', [userId])
        return rows[0].count
    }
}

export default loanModel
