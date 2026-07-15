import mysql from 'mysql2/promise'
import fs from 'fs'
import dotenvFlow from 'dotenv-flow'

dotenvFlow.config()

const pool = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
})

const esc = (s) => (s == null ? null : String(s).replace(/'/g, "''"))
const fmt = (d) => (d ? new Date(d).toISOString().slice(0, 19).replace('T', ' ') : null)
const sub = (table, pub) =>
    pub ? `(SELECT id FROM ${table} WHERE userId=@userId AND publicId='${pub}' LIMIT 1)` : 'NULL'

const [rows] = await pool.query(`
  SELECT t.*, a.publicId AS accountPublicId, ta.publicId AS targetAccountPublicId,
         c.publicId AS categoryPublicId, c.name AS categoryName, c.type AS categoryType, c.icon AS categoryIcon,
         p.publicId AS partyPublicId
  FROM transactions t
  JOIN accounts a ON a.id = t.accountId
  LEFT JOIN accounts ta ON ta.id = t.targetAccountId
  LEFT JOIN categories c ON c.id = t.categoryId
  LEFT JOIN parties p ON p.id = t.partyId
  WHERE t.userId=1 AND t.isDeleted=0 AND t.id >= 7542
  ORDER BY t.id
`)

let sql = `-- Prod delta sync for userId=15 (run in Hostinger phpMyAdmin)
-- Missing transactions + account balance alignment
SET @userId := 15;

`

const catKeys = new Set()
for (const t of rows) {
    if (t.categoryPublicId) catKeys.add(t.categoryPublicId)
}

if (catKeys.size) {
    sql += '-- Ensure categories exist (by publicId)\n'
    const [cats] = await pool.query(
        `SELECT publicId, name, type, icon FROM categories WHERE publicId IN (${[...catKeys].map(() => '?').join(',')})`,
        [...catKeys]
    )
    for (const c of cats) {
        sql += `INSERT INTO categories (publicId, userId, name, type, icon, isDeleted, createdAt, updatedAt)
SELECT '${c.publicId}', @userId, '${esc(c.name)}', '${c.type}', '${esc(c.icon)}', 0, NOW(), NOW()
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM categories WHERE userId=@userId AND publicId='${c.publicId}');

`
    }
}

sql += '-- Missing transactions\n'
for (const t of rows) {
    sql += `-- ${t.title} (₹${t.amount})\n`
    sql += `INSERT INTO transactions (publicId, userId, accountId, targetAccountId, categoryId, partyId, type, amount, title, notes, date, balanceSnapshot, isDeleted, createdAt, updatedAt)
SELECT '${t.publicId}', @userId, ${sub('accounts', t.accountPublicId)}, ${sub('accounts', t.targetAccountPublicId)}, ${sub('categories', t.categoryPublicId)}, ${sub('parties', t.partyPublicId)}, '${t.type}', ${t.amount}, '${esc(t.title)}', ${t.notes == null ? 'NULL' : `'${esc(t.notes)}'`}, '${fmt(t.date)}', ${t.balanceSnapshot ?? 'NULL'}, ${t.isDeleted ?? 0}, '${fmt(t.createdAt)}', '${fmt(t.updatedAt)}'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM transactions x WHERE x.publicId='${t.publicId}');

`
}

const [accs] = await pool.query('SELECT publicId, name, balance FROM accounts WHERE userId=1 AND isDeleted=0 ORDER BY name')
sql += '-- Account balances (match local)\n'
for (const a of accs) {
    sql += `UPDATE accounts SET balance=${a.balance}, updatedAt=NOW() WHERE userId=@userId AND publicId='${a.publicId}' AND isDeleted=0; -- ${a.name}\n`
}

sql += `
SELECT 'accounts' t, COUNT(*) c FROM accounts WHERE userId=@userId AND isDeleted=0
UNION ALL SELECT 'transactions', COUNT(*) FROM transactions WHERE userId=@userId AND isDeleted=0;
`

const out = 'script/sync_delta_user15.sql'
fs.writeFileSync(out, sql)
console.log(`Wrote ${out} (${rows.length} transactions, ${accs.length} balance updates)`)
await pool.end()
