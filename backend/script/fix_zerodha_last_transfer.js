/**
 * One-off: apply investedAmount/currentAmount delta for last Zerodha→KOTAK
 * transfer that ran before investment cash-flow tracking existed.
 *
 *   node script/fix_zerodha_last_transfer.js
 */
import mysql from 'mysql2/promise'
import dotenvFlow from 'dotenv-flow'

dotenvFlow.config()

const pool = await mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
})

const TXN_ID = 7587
const ZERODHA_ID = 11

const connection = await pool.getConnection()
try {
    await connection.beginTransaction()

    const [[txn]] = await connection.query(
        `SELECT id, type, amount, accountId, targetAccountId, title
         FROM transactions WHERE id=? AND isDeleted=0`,
        [TXN_ID]
    )
    if (!txn) throw new Error(`Transaction ${TXN_ID} not found`)
    if (txn.accountId !== ZERODHA_ID || txn.type !== 'transfer') {
        throw new Error('Unexpected transaction shape — aborting')
    }

    const [[acc]] = await connection.query(
        `SELECT id, name, balance, investedAmount, currentAmount
         FROM accounts WHERE id=? AND isDeleted=0 FOR UPDATE`,
        [ZERODHA_ID]
    )

    const amount = Number(txn.amount)
    const investedBefore = Number(acc.investedAmount)
    const currentBefore = Number(acc.currentAmount)
    const balance = Number(acc.balance)

    // This transfer only moved balance; restore invested/current as if cash-flow ran.
    const investedAfter = Math.max(0, investedBefore - amount)
    const currentAfter = balance // keep current in sync with balance after withdrawal

    console.log('Before:', {
        balance,
        investedAmount: investedBefore,
        currentAmount: currentBefore,
    })
    console.log(`Applying -${amount} to invested (txn "${txn.title}")`)

    await connection.query(
        `UPDATE accounts
         SET investedAmount=?, currentAmount=?, updatedAt=NOW()
         WHERE id=?`,
        [investedAfter, currentAfter, ZERODHA_ID]
    )

    await connection.commit()

    const [[after]] = await pool.query(
        `SELECT name, balance, investedAmount, currentAmount FROM accounts WHERE id=?`,
        [ZERODHA_ID]
    )
    console.log('After:', after)
    console.log('Done.')
} catch (err) {
    await connection.rollback()
    throw err
} finally {
    connection.release()
    await pool.end()
}
