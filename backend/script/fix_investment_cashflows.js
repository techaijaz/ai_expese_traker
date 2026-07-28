/**
 * Repair Gullak (and optionally other INVESTMENT accounts) so invested/current
 * match the simple cash-flow rule after older transfers only updated balance.
 *
 * Opening: invested = opening txn amount, current/balance = opening balanceSnapshot
 * Then each cash in/out applies the same delta to invested + current (floor 0).
 * Final currentAmount is synced to live balance (source of truth for UI Current).
 *
 *   node script/fix_investment_cashflows.js
 *   ACCOUNT_NAME=Gullak node script/fix_investment_cashflows.js
 */
import mysql from 'mysql2/promise'
import dotenvFlow from 'dotenv-flow'

dotenvFlow.config()

const accountName = process.env.ACCOUNT_NAME || 'Gullak'
const userId = Number(process.env.USER_ID || 1)

const pool = await mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
})

const connection = await pool.getConnection()
try {
    await connection.beginTransaction()

    const [accounts] = await connection.query(
        `SELECT id, name, type, balance, investedAmount, currentAmount
         FROM accounts
         WHERE userId=? AND name=? AND type='INVESTMENT' AND isDeleted=0
         FOR UPDATE`,
        [userId, accountName]
    )
    if (!accounts.length) throw new Error(`Investment account "${accountName}" not found`)

    const acc = accounts[0]
    const accountId = acc.id

    const [txns] = await connection.query(
        `SELECT id, type, amount, title, accountId, targetAccountId, balanceSnapshot
         FROM transactions
         WHERE userId=? AND isDeleted=0 AND (accountId=? OR targetAccountId=?)
         ORDER BY createdAt ASC, id ASC`,
        [userId, accountId, accountId]
    )

    let invested = 0
    let sawOpening = false

    for (const t of txns) {
        const amt = Number(t.amount)
        if (t.title === 'Opening Balance' && t.accountId === accountId) {
            invested = amt
            sawOpening = true
            continue
        }
        let delta = 0
        if (t.type === 'income' || (t.type === 'transfer' && t.targetAccountId === accountId)) {
            delta = amt
        } else if (
            t.type === 'expense' ||
            (t.type === 'transfer' && t.accountId === accountId)
        ) {
            delta = -amt
        }
        invested = Math.max(0, invested + delta)
    }

    if (!sawOpening) {
        // Fallback: treat current invested as baseline if no opening txn
        invested = Math.max(0, Number(acc.investedAmount))
    }

    const balance = Number(acc.balance)
    // UI Current = balance; keep currentAmount in sync after repair
    const currentAmount = Math.max(0, balance)
    const investedRounded = Math.round(invested * 100) / 100

    console.log(`${acc.name} before:`, {
        balance: acc.balance,
        investedAmount: acc.investedAmount,
        currentAmount: acc.currentAmount,
    })
    console.log(`${acc.name} after:`, {
        balance,
        investedAmount: investedRounded,
        currentAmount,
    })

    await connection.query(
        `UPDATE accounts
         SET investedAmount=?, currentAmount=?, updatedAt=NOW()
         WHERE id=? AND userId=?`,
        [investedRounded, currentAmount, accountId, userId]
    )

    await connection.commit()
    console.log('Done.')
} catch (err) {
    await connection.rollback()
    throw err
} finally {
    connection.release()
    await pool.end()
}
