/**
 * Fix doubled opening-balance accounts (balance was 2× opening amount).
 *
 * Usage:
 *   node script/fix_accounts.js                    # local userId=1
 *   USER_ID=15 node script/fix_accounts.js         # local DB, different user
 *
 * Prod DB par chalane ke liye env vars set karo:
 *   DB_HOST=... DB_USER=... DB_PASSWORD=... DB_NAME=... USER_ID=15 node script/fix_accounts.js
 */
import mysql from 'mysql2/promise'
import dotenvFlow from 'dotenv-flow'

dotenvFlow.config()

const userId = Number(process.env.USER_ID || 1)
const DOUBLE_FIX_ACCOUNTS = (process.env.FIX_ACCOUNTS || 'KOTAK,UBI').split(',').map((s) => s.trim())

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 2
})

async function fixDoubledOpeningBalance(connection, accountName) {
    const [accounts] = await connection.query(
        'SELECT id, name, balance FROM accounts WHERE userId=? AND name=? AND isDeleted=0',
        [userId, accountName]
    )
    if (!accounts.length) {
        console.log(`  ${accountName}: account not found, skipping`)
        return
    }

    const account = accounts[0]
    const [openingRows] = await connection.query(
        `SELECT id, amount, balanceSnapshot
         FROM transactions
         WHERE userId=? AND accountId=? AND title='Opening Balance' AND isDeleted=0
         ORDER BY id DESC LIMIT 1`,
        [userId, account.id]
    )

    if (!openingRows.length) {
        console.log(`  ${accountName}: no Opening Balance transaction, skipping`)
        return
    }

    const openingTxn = openingRows[0]
    const currentBalance = Number(account.balance)
    const openingAmount = Number(openingTxn.amount)
    const doubledBalance = openingAmount * 2

    if (Math.abs(currentBalance - doubledBalance) >= 0.02) {
        console.log(
            `  ${accountName}: balance ₹${currentBalance} is not 2× opening (₹${openingAmount}), skipping`
        )
        return
    }

    const correctedBalance = openingAmount

    await connection.query('UPDATE accounts SET balance=? WHERE id=? AND userId=?', [
        correctedBalance,
        account.id,
        userId
    ])
    await connection.query('UPDATE transactions SET balanceSnapshot=? WHERE id=? AND userId=?', [
        correctedBalance,
        openingTxn.id,
        userId
    ])

    console.log(
        `  ${accountName}: fixed ₹${currentBalance} → ₹${correctedBalance} (removed duplicate opening balance credit)`
    )
}

async function fixAccounts() {
    console.log(`Fixing doubled balances for userId=${userId}: ${DOUBLE_FIX_ACCOUNTS.join(', ')}`)

    const connection = await pool.getConnection()
    try {
        await connection.beginTransaction()

        for (const name of DOUBLE_FIX_ACCOUNTS) {
            await fixDoubledOpeningBalance(connection, name)
        }

        await connection.commit()
    } catch (err) {
        await connection.rollback()
        throw err
    } finally {
        connection.release()
    }

    const [accs] = await pool.query(
        'SELECT id, name, type, balance, creditLimit FROM accounts WHERE userId=? AND isDeleted=0 ORDER BY name',
        [userId]
    )
    console.log('\nFinal accounts:')
    accs.forEach((a) => {
        let line = `  [${a.id}] ${a.name} (${a.type}): balance=₹${Number(a.balance).toLocaleString('en-IN')}`
        if (a.creditLimit) line += `, limit=₹${Number(a.creditLimit).toLocaleString('en-IN')}`
        console.log(line)
    })

    await pool.end()
}

fixAccounts().catch((err) => {
    console.error(err)
    pool.end()
})
