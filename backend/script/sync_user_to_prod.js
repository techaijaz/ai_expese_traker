/**
 * Incremental sync: local user → prod user (by publicId, no wipe).
 * Missing categories/accounts/parties/transactions insert hote hain;
 * account balances prod par local ke saath align ho jate hain.
 *
 * Usage:
 *   SOURCE_USER_ID=1 TARGET_USER_ID=15 \
 *   PROD_DB_HOST=... PROD_DB_USER=... PROD_DB_PASSWORD=... PROD_DB_NAME=... \
 *   node script/sync_user_to_prod.js
 *
 *   node script/sync_user_to_prod.js --dry-run
 *   node script/sync_user_to_prod.js --compare-only
 */
import mysql from 'mysql2/promise'
import dotenvFlow from 'dotenv-flow'

dotenvFlow.config()

const SOURCE_USER_ID = Number(process.env.SOURCE_USER_ID || 1)
const TARGET_USER_ID = Number(process.env.TARGET_USER_ID || 15)
const DRY_RUN = process.argv.includes('--dry-run')
const COMPARE_ONLY = process.argv.includes('--compare-only')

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

const idMaps = {
    categories: new Map(),
    accounts: new Map(),
    parties: new Map()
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

function remapField(row, field, map, label) {
    if (row[field] == null) return
    const mapped = map.get(row[field])
    if (mapped == null) {
        throw new Error(`Missing ${label} remap for ${field}=${row[field]} (txn publicId=${row.publicId})`)
    }
    row[field] = mapped
}

async function loadPublicIdIndex(conn, table, userId, userCol = 'userId') {
    const [rows] = await conn.query(`SELECT id, publicId FROM \`${table}\` WHERE \`${userCol}\` = ?`, [userId])
    return new Map(rows.map((r) => [r.publicId, r.id]))
}

async function compareCounts(source, target) {
    const tables = [
        ['categories', 'userId'],
        ['accounts', 'userId'],
        ['parties', 'userId'],
        ['transactions', 'userId']
    ]

    console.log('\n=== Local vs Prod comparison ===')
    console.log(`${'Table'.padEnd(16)} ${'Local'.padStart(8)} ${'Prod'.padStart(8)} ${'Diff'.padStart(8)}`)
    console.log('-'.repeat(44))

    for (const [table, userCol] of tables) {
        const [[src]] = await source.query(
            `SELECT COUNT(*) AS c FROM \`${table}\` WHERE \`${userCol}\` = ? AND (isDeleted = 0 OR isDeleted IS NULL)`,
            [SOURCE_USER_ID]
        )
        const [[tgt]] = await target.query(
            `SELECT COUNT(*) AS c FROM \`${table}\` WHERE \`${userCol}\` = ? AND (isDeleted = 0 OR isDeleted IS NULL)`,
            [TARGET_USER_ID]
        )
        const diff = src.c - tgt.c
        console.log(`${table.padEnd(16)} ${String(src.c).padStart(8)} ${String(tgt.c).padStart(8)} ${String(diff).padStart(8)}`)
    }

    const [srcAccounts] = await source.query(
        'SELECT publicId, name, balance FROM accounts WHERE userId = ? AND isDeleted = 0 ORDER BY name',
        [SOURCE_USER_ID]
    )
    const tgtByPublicId = await loadPublicIdIndex(target, 'accounts', TARGET_USER_ID)
    const [tgtAccounts] = await target.query(
        'SELECT id, publicId, name, balance FROM accounts WHERE userId = ? AND isDeleted = 0',
        [TARGET_USER_ID]
    )
    const tgtBalanceByPublicId = new Map(tgtAccounts.map((a) => [a.publicId, a]))

    console.log('\n=== Account balance mismatches ===')
    let balanceMismatches = 0
    for (const acc of srcAccounts) {
        const prod = tgtBalanceByPublicId.get(acc.publicId)
        if (!prod) {
            console.log(`  MISSING on prod: ${acc.name} (${acc.publicId})`)
            balanceMismatches++
            continue
        }
        if (Math.abs(Number(acc.balance) - Number(prod.balance)) >= 0.01) {
            console.log(
                `  ${acc.name}: local ₹${Number(acc.balance).toFixed(2)} vs prod ₹${Number(prod.balance).toFixed(2)}`
            )
            balanceMismatches++
        }
    }
    if (balanceMismatches === 0) console.log('  (none)')

    const [srcTxnPublicIds] = await source.query(
        'SELECT publicId FROM transactions WHERE userId = ? AND isDeleted = 0',
        [SOURCE_USER_ID]
    )
    const [tgtTxnPublicIds] = await target.query(
        'SELECT publicId FROM transactions WHERE userId = ? AND isDeleted = 0',
        [TARGET_USER_ID]
    )
    const tgtTxnSet = new Set(tgtTxnPublicIds.map((r) => r.publicId))
    const missing = srcTxnPublicIds.filter((r) => !tgtTxnSet.has(r.publicId))

    console.log(`\n=== Missing transactions on prod: ${missing.length} ===`)
    if (missing.length) {
        const placeholders = missing.map(() => '?').join(',')
        const [rows] = await source.query(
            `SELECT publicId, title, amount, type, date, createdAt
             FROM transactions WHERE publicId IN (${placeholders}) ORDER BY id`,
            missing.map((r) => r.publicId)
        )
        rows.slice(-20).forEach((r) => {
            console.log(`  ${r.date?.toISOString?.()?.slice(0, 10) || r.date} | ${r.type} | ₹${r.amount} | ${r.title}`)
        })
        if (rows.length > 20) console.log(`  ... and ${rows.length - 20} more`)
    }
}

async function syncCategories(source, target) {
    console.log('\n--- Sync categories ---')
    const [rows] = await source.query(
        'SELECT * FROM categories WHERE userId = ? AND isDeleted = 0 ORDER BY parentId IS NOT NULL, id',
        [SOURCE_USER_ID]
    )
    const tgtByPublicId = await loadPublicIdIndex(target, 'categories', TARGET_USER_ID)

    for (const row of rows) {
        let tgtId = tgtByPublicId.get(row.publicId)
        if (!tgtId) {
            const copy = { ...row, userId: TARGET_USER_ID }
            if (copy.parentId != null) {
                copy.parentId = idMaps.categories.get(copy.parentId) ?? null
            }
            if (DRY_RUN) {
                console.log(`  [dry-run] would insert category: ${row.name}`)
                tgtId = -row.id
            } else {
                tgtId = await insertRow(target, 'categories', copy)
                console.log(`  + category: ${row.name}`)
            }
            tgtByPublicId.set(row.publicId, tgtId)
        }
        idMaps.categories.set(row.id, tgtId)
    }
    console.log(`Categories mapped: ${idMaps.categories.size}`)
}

async function syncAccounts(source, target) {
    console.log('\n--- Sync accounts ---')
    const [rows] = await source.query('SELECT * FROM accounts WHERE userId = ? AND isDeleted = 0', [SOURCE_USER_ID])
    const tgtByPublicId = await loadPublicIdIndex(target, 'accounts', TARGET_USER_ID)

    for (const row of rows) {
        let tgtId = tgtByPublicId.get(row.publicId)
        if (!tgtId) {
            if (DRY_RUN) {
                console.log(`  [dry-run] would insert account: ${row.name}`)
                tgtId = -row.id
            } else {
                tgtId = await insertRow(target, 'accounts', row, { userId: TARGET_USER_ID })
                console.log(`  + account: ${row.name}`)
            }
            tgtByPublicId.set(row.publicId, tgtId)
        }
        idMaps.accounts.set(row.id, tgtId)
    }
    console.log(`Accounts mapped: ${idMaps.accounts.size}`)
}

async function syncParties(source, target) {
    console.log('\n--- Sync parties ---')
    const [rows] = await source.query('SELECT * FROM parties WHERE userId = ? AND isDeleted = 0', [SOURCE_USER_ID])
    const tgtByPublicId = await loadPublicIdIndex(target, 'parties', TARGET_USER_ID)

    for (const row of rows) {
        let tgtId = tgtByPublicId.get(row.publicId)
        if (!tgtId) {
            if (DRY_RUN) {
                console.log(`  [dry-run] would insert party: ${row.name}`)
                tgtId = -row.id
            } else {
                tgtId = await insertRow(target, 'parties', row, { userId: TARGET_USER_ID })
                console.log(`  + party: ${row.name}`)
            }
            tgtByPublicId.set(row.publicId, tgtId)
        }
        idMaps.parties.set(row.id, tgtId)
    }
    console.log(`Parties mapped: ${idMaps.parties.size}`)
}

async function syncTransactions(source, target) {
    console.log('\n--- Sync transactions ---')
    const [tgtTxnPublicIds] = await target.query(
        'SELECT publicId FROM transactions WHERE userId = ? AND isDeleted = 0',
        [TARGET_USER_ID]
    )
    const existing = new Set(tgtTxnPublicIds.map((r) => r.publicId))

    const [rows] = await source.query(
        'SELECT * FROM transactions WHERE userId = ? AND isDeleted = 0 ORDER BY id',
        [SOURCE_USER_ID]
    )

    let inserted = 0
    let skipped = 0

    for (const row of rows) {
        if (existing.has(row.publicId)) {
            skipped++
            continue
        }

        const copy = { ...row, userId: TARGET_USER_ID }
        remapField(copy, 'accountId', idMaps.accounts, 'account')
        remapField(copy, 'targetAccountId', idMaps.accounts, 'account')
        if (copy.categoryId != null) remapField(copy, 'categoryId', idMaps.categories, 'category')
        if (copy.partyId != null) remapField(copy, 'partyId', idMaps.parties, 'party')

        if (DRY_RUN) {
            console.log(`  [dry-run] would insert txn: ${row.title} (₹${row.amount})`)
        } else {
            await insertRow(target, 'transactions', copy)
            console.log(`  + txn: ${row.title} (₹${row.amount})`)
        }
        inserted++
    }

    console.log(`Transactions: ${inserted} inserted, ${skipped} already on prod`)
}

async function syncAccountBalances(source, target) {
    console.log('\n--- Sync account balances ---')
    const [srcAccounts] = await source.query(
        'SELECT publicId, name, balance FROM accounts WHERE userId = ? AND isDeleted = 0',
        [SOURCE_USER_ID]
    )

    let updated = 0
    for (const acc of srcAccounts) {
        if (DRY_RUN) {
            console.log(`  [dry-run] would update balance: ${acc.name} → ₹${acc.balance}`)
            updated++
            continue
        }
        const [result] = await target.query(
            'UPDATE accounts SET balance = ?, updatedAt = NOW() WHERE userId = ? AND publicId = ? AND isDeleted = 0',
            [acc.balance, TARGET_USER_ID, acc.publicId]
        )
        if (result.affectedRows > 0) {
            console.log(`  ✓ ${acc.name}: ₹${Number(acc.balance).toFixed(2)}`)
            updated++
        } else {
            console.log(`  ! ${acc.name}: not found on prod`)
        }
    }
    console.log(`Balances updated: ${updated}`)
}

async function main() {
    for (const [k, v] of Object.entries(targetConfig)) {
        if (!v && k !== 'port') throw new Error(`Missing PROD config: PROD_DB_${k.toUpperCase()}`)
    }

    const source = await mysql.createConnection(sourceConfig)
    const target = await mysql.createConnection(targetConfig)

    try {
        console.log(`Sync local userId=${SOURCE_USER_ID} → prod userId=${TARGET_USER_ID}${DRY_RUN ? ' (DRY RUN)' : ''}`)

        await compareCounts(source, target)
        if (COMPARE_ONLY) return

        if (!DRY_RUN) await target.beginTransaction()

        await syncCategories(source, target)
        await syncAccounts(source, target)
        await syncParties(source, target)
        await syncTransactions(source, target)
        await syncAccountBalances(source, target)

        if (!DRY_RUN) {
            await target.commit()
            console.log('\n=== Sync complete ===')
            await compareCounts(source, target)
        } else {
            console.log('\n=== Dry run complete (no changes written) ===')
        }
    } catch (err) {
        if (!DRY_RUN) await target.rollback()
        console.error('Sync failed:', err.message)
        process.exit(1)
    } finally {
        await source.end()
        await target.end()
    }
}

main()
