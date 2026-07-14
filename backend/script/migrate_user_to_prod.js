/**
 * Migrate one user's data from local DB to production DB with ID remapping.
 *
 * Usage:
 *   # Step 1 — sirf prod user 15 ka purana data saaf karo:
 *   PROD_DB_HOST=... PROD_DB_USER=... PROD_DB_PASSWORD=... PROD_DB_NAME=... \
 *   node script/migrate_user_to_prod.js --clean-only
 *
 *   # Step 2 — local se migrate karo (cleanup auto hoga):
 *   SOURCE_USER_ID=1 TARGET_USER_ID=15 \
 *   PROD_DB_HOST=... PROD_DB_USER=... PROD_DB_PASSWORD=... PROD_DB_NAME=... \
 *   node script/migrate_user_to_prod.js
 *
 * Local DB uses backend/.env (DB_HOST, DB_USER, etc.)
 */
import mysql from 'mysql2/promise'
import dotenvFlow from 'dotenv-flow'

dotenvFlow.config()

const SOURCE_USER_ID = Number(process.env.SOURCE_USER_ID || 1)
const TARGET_USER_ID = Number(process.env.TARGET_USER_ID || 15)

const sourceConfig = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
}

const targetConfig = {
    host: process.env.PROD_DB_HOST,
    port: Number(process.env.PROD_DB_PORT || 3306),
    user: process.env.PROD_DB_USER,
    password: process.env.PROD_DB_PASSWORD,
    database: process.env.PROD_DB_NAME
}

const maps = {
    categories: new Map(),
    accounts: new Map(),
    parties: new Map(),
    transactions: new Map(),
    budgets: new Map(),
    formal_loans: new Map(),
    recurring: new Map()
}

function remap(row, field, map) {
    if (row[field] == null) return row
    const mapped = map.get(row[field])
    if (mapped == null) {
        throw new Error(`Missing remap for ${field}=${row[field]}`)
    }
    row[field] = mapped
}

async function insertRow(conn, table, row, overrides = {}) {
    const data = { ...row, ...overrides }
    delete data.id
    const cols = Object.keys(data)
    const placeholders = cols.map(() => '?').join(', ')
    const sql = `INSERT INTO \`${table}\` (\`${cols.join('`, `')}\`) VALUES (${placeholders})`
    const [result] = await conn.query(sql, cols.map((c) => data[c]))
    return result.insertId
}

async function deleteTargetUserData(conn, userId) {
    console.log(`\n=== Cleaning ALL existing prod data for userId=${userId} ===`)

    const [userRows] = await conn.query('SELECT id, email, publicId FROM users WHERE id = ?', [userId])
    if (!userRows.length) {
        console.log('No existing user found — nothing to clean.')
        return
    }

    const { email, publicId } = userRows[0]
    console.log(`Target user: ${email} (publicId: ${publicId})`)

    // Delete in FK-safe order (children first)
    const steps = [
        // split tables use publicId, not userId
        ['split_transactions', `DELETE st FROM split_transactions st
            INNER JOIN split_events se ON st.event_id = se.publicId
            WHERE se.created_by = ? OR se.admin = ?`, [publicId, publicId]],
        ['split_members', `DELETE sm FROM split_members sm
            INNER JOIN split_events se ON sm.event_id = se.publicId
            WHERE se.created_by = ? OR se.admin = ?`, [publicId, publicId]],
        ['split_events', 'DELETE FROM split_events WHERE created_by = ? OR admin = ?', [publicId, publicId]],
        ['loan_schedules', 'DELETE FROM loan_schedules WHERE userId = ?', [userId]],
        ['loans', 'DELETE FROM loans WHERE userId = ?', [userId]],
        ['assets', 'DELETE FROM assets WHERE userId = ?', [userId]],
        ['budget_periods', 'DELETE FROM budget_periods WHERE userId = ?', [userId]],
        ['transactions', 'DELETE FROM transactions WHERE userId = ?', [userId]],
        ['formal_loans', 'DELETE FROM formal_loans WHERE userId = ?', [userId]],
        ['budgets', 'DELETE FROM budgets WHERE userId = ?', [userId]],
        ['recurring_transactions', 'DELETE FROM recurring_transactions WHERE userId = ?', [userId]],
        ['data_exports', 'DELETE FROM data_exports WHERE userId = ?', [userId]],
        ['pending_sms_transactions', 'DELETE FROM pending_sms_transactions WHERE user_id = ?', [userId]],
        ['user_ai_usage', 'DELETE FROM user_ai_usage WHERE user_id = ?', [userId]],
        ['system_notifications', 'DELETE FROM system_notifications WHERE user_id = ?', [userId]],
        ['accounts', 'DELETE FROM accounts WHERE userId = ?', [userId]],
        ['parties', 'DELETE FROM parties WHERE userId = ?', [userId]],
        // child categories before parent (self-referencing FK)
        ['categories (children)', 'DELETE FROM categories WHERE userId = ? AND parentId IS NOT NULL', [userId]],
        ['categories (parents)', 'DELETE FROM categories WHERE userId = ?', [userId]],
        ['settings', 'DELETE FROM settings WHERE userId = ?', [userId]],
        ['users', 'DELETE FROM users WHERE id = ?', [userId]]
    ]

    for (const [label, sql, params] of steps) {
        const [result] = await conn.query(sql, params)
        const deleted = result.affectedRows ?? 0
        if (deleted > 0) console.log(`  ✓ ${label}: ${deleted} row(s) deleted`)
    }

    console.log('=== Cleanup complete ===\n')
}

async function migrateUser(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM users WHERE id = ?', [SOURCE_USER_ID])
    if (!rows.length) throw new Error(`Source user ${SOURCE_USER_ID} not found`)

    const user = { ...rows[0], id: targetUserId }
    const cols = Object.keys(user)
    const placeholders = cols.map(() => '?').join(', ')
    await target.query(
        `INSERT INTO users (\`${cols.join('`, `')}\`) VALUES (${placeholders})`,
        cols.map((c) => user[c])
    )
    console.log(`User migrated → prod id=${targetUserId}`)
}

async function migrateCategories(source, target, targetUserId) {
    const [rows] = await source.query(
        'SELECT * FROM categories WHERE userId = ? ORDER BY parentId IS NOT NULL, id',
        [SOURCE_USER_ID]
    )
    for (const row of rows) {
        const oldId = row.id
        const copy = { ...row, userId: targetUserId }
        if (copy.parentId != null) remap(copy, 'parentId', maps.categories)
        const newId = await insertRow(target, 'categories', copy)
        maps.categories.set(oldId, newId)
    }
    console.log(`Categories: ${rows.length}`)
}

async function migrateAccounts(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM accounts WHERE userId = ?', [SOURCE_USER_ID])
    for (const row of rows) {
        const newId = await insertRow(target, 'accounts', row, { userId: targetUserId })
        maps.accounts.set(row.id, newId)
    }
    console.log(`Accounts: ${rows.length}`)
}

async function migrateParties(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM parties WHERE userId = ?', [SOURCE_USER_ID])
    for (const row of rows) {
        const newId = await insertRow(target, 'parties', row, { userId: targetUserId })
        maps.parties.set(row.id, newId)
    }
    console.log(`Parties: ${rows.length}`)
}

async function migrateBudgets(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM budgets WHERE userId = ?', [SOURCE_USER_ID])
    for (const row of rows) {
        const copy = { ...row, userId: targetUserId }
        remap(copy, 'categoryId', maps.categories)
        const newId = await insertRow(target, 'budgets', copy)
        maps.budgets.set(row.id, newId)
    }
    console.log(`Budgets: ${rows.length}`)
}

async function migrateRecurring(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM recurring_transactions WHERE userId = ?', [SOURCE_USER_ID])
    for (const row of rows) {
        const copy = { ...row, userId: targetUserId }
        remap(copy, 'accountId', maps.accounts)
        if (copy.categoryId != null) remap(copy, 'categoryId', maps.categories)
        if (copy.toAccountId != null) remap(copy, 'toAccountId', maps.accounts)
        const newId = await insertRow(target, 'recurring_transactions', copy)
        maps.recurring.set(row.id, newId)
    }
    console.log(`Recurring: ${rows.length}`)
}

async function migrateTransactions(source, target, targetUserId) {
    const [rows] = await source.query(
        'SELECT * FROM transactions WHERE userId = ? ORDER BY id',
        [SOURCE_USER_ID]
    )
    const batchSize = 200
    let done = 0

    for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize)
        for (const row of batch) {
            const copy = { ...row, userId: targetUserId }
            remap(copy, 'accountId', maps.accounts)
            if (copy.targetAccountId != null) remap(copy, 'targetAccountId', maps.accounts)
            if (copy.categoryId != null) remap(copy, 'categoryId', maps.categories)
            if (copy.partyId != null) remap(copy, 'partyId', maps.parties)
            if (copy.recurringId != null) remap(copy, 'recurringId', maps.recurring)
            const newId = await insertRow(target, 'transactions', copy)
            maps.transactions.set(row.id, newId)
            done++
        }
        console.log(`Transactions: ${done}/${rows.length}`)
    }
}

async function migrateAssets(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM assets WHERE userId = ?', [SOURCE_USER_ID])
    for (const row of rows) {
        const copy = { ...row, userId: targetUserId }
        if (copy.transactionId != null) remap(copy, 'transactionId', maps.transactions)
        await insertRow(target, 'assets', copy)
    }
    console.log(`Assets: ${rows.length}`)
}

async function migrateFormalLoans(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM formal_loans WHERE userId = ?', [SOURCE_USER_ID])
    for (const row of rows) {
        const copy = { ...row, userId: targetUserId }
        if (copy.associatedAccountId != null) remap(copy, 'associatedAccountId', maps.accounts)
        const newId = await insertRow(target, 'formal_loans', copy)
        maps.formal_loans.set(row.id, newId)
    }
    console.log(`Formal loans: ${rows.length}`)
}

async function migrateLoanSchedules(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM loan_schedules WHERE userId = ?', [SOURCE_USER_ID])
    for (const row of rows) {
        const copy = { ...row, userId: targetUserId }
        remap(copy, 'loanId', maps.formal_loans)
        if (copy.transactionId != null) remap(copy, 'transactionId', maps.transactions)
        await insertRow(target, 'loan_schedules', copy)
    }
    console.log(`Loan schedules: ${rows.length}`)
}

async function migrateBudgetPeriods(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM budget_periods WHERE userId = ?', [SOURCE_USER_ID])
    for (const row of rows) {
        const copy = { ...row, userId: targetUserId }
        remap(copy, 'budgetId', maps.budgets)
        await insertRow(target, 'budget_periods', copy)
    }
    console.log(`Budget periods: ${rows.length}`)
}

async function migrateLoans(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM loans WHERE userId = ?', [SOURCE_USER_ID])
    for (const row of rows) {
        const copy = { ...row, userId: targetUserId }
        if (copy.partyId != null) remap(copy, 'partyId', maps.parties)
        if (copy.accountId != null) remap(copy, 'accountId', maps.accounts)
        if (copy.transactionId != null) remap(copy, 'transactionId', maps.transactions)
        await insertRow(target, 'loans', copy)
    }
    console.log(`Loans: ${rows.length}`)
}

async function migrateSettings(source, target, targetUserId) {
    const [rows] = await source.query('SELECT * FROM settings WHERE userId = ?', [SOURCE_USER_ID])
    for (const row of rows) {
        await insertRow(target, 'settings', row, { userId: targetUserId })
    }
    console.log(`Settings: ${rows.length}`)
}

async function main() {
    const cleanOnly = process.argv.includes('--clean-only')

    for (const [k, v] of Object.entries(targetConfig)) {
        if (!v && k !== 'port') throw new Error(`Missing PROD config: ${k}`)
    }

    const source = cleanOnly ? null : await mysql.createConnection(sourceConfig)
    const target = await mysql.createConnection(targetConfig)

    try {
        if (cleanOnly) {
            console.log(`CLEAN-ONLY mode: userId=${TARGET_USER_ID}`)
            await target.beginTransaction()
            await deleteTargetUserData(target, TARGET_USER_ID)
            await target.commit()
            console.log('Done. Ab migrate chalao bina --clean-only ke.')
            return
        }

        console.log(`Migrating user ${SOURCE_USER_ID} (local) → ${TARGET_USER_ID} (prod)`)
        await target.beginTransaction()

        await deleteTargetUserData(target, TARGET_USER_ID)
        await migrateUser(source, target, TARGET_USER_ID)
        await migrateCategories(source, target, TARGET_USER_ID)
        await migrateAccounts(source, target, TARGET_USER_ID)
        await migrateParties(source, target, TARGET_USER_ID)
        await migrateBudgets(source, target, TARGET_USER_ID)
        await migrateRecurring(source, target, TARGET_USER_ID)
        await migrateTransactions(source, target, TARGET_USER_ID)
        await migrateAssets(source, target, TARGET_USER_ID)
        await migrateFormalLoans(source, target, TARGET_USER_ID)
        await migrateLoanSchedules(source, target, TARGET_USER_ID)
        await migrateBudgetPeriods(source, target, TARGET_USER_ID)
        await migrateLoans(source, target, TARGET_USER_ID)
        await migrateSettings(source, target, TARGET_USER_ID)

        await target.commit()
        console.log('Migration completed successfully.')
    } catch (err) {
        await target.rollback()
        console.error('Migration failed:', err.message)
        process.exit(1)
    } finally {
        if (source) await source.end()
        await target.end()
    }
}

main()
