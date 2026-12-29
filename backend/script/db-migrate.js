import mysql from 'mysql2/promise'
import dotenvFlow from 'dotenv-flow'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

// Setup __dirname for ES modules
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenvFlow.config()

const dbConfig = {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    multipleStatements: true
}

const action = process.argv[2] || 'up'

async function migrate() {
    let connection
    try {
        connection = await mysql.createConnection({
            host: dbConfig.host,
            port: dbConfig.port,
            user: dbConfig.user,
            password: dbConfig.password,
            multipleStatements: true
        })

        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\``)
        await connection.query(`USE \`${dbConfig.database}\``)

        await connection.query(`
            CREATE TABLE IF NOT EXISTS migrations_log (
                id INT AUTO_INCREMENT PRIMARY KEY,
                migration_name VARCHAR(255) NOT NULL,
                applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `)

        if (action === 'up') {
            await handleUp(connection)
        } else if (action === 'rollback') {
            await handleRollback(connection)
        } else {
            console.error('Invalid action. Use "up" or "rollback".')
        }
    } catch (error) {
        console.error('Migration failed:')
        console.error(error.message)
        process.exit(1)
    } finally {
        if (connection) await connection.end()
    }
}

async function handleUp(connection) {
    console.log('Running UP migrations...')

    // Check for baseline
    const [rows] = await connection.query('SELECT * FROM migrations_log WHERE migration_name = "baseline"')
    if (rows.length === 0) {
        // Check if users table exists to determine if this is an existing database
        const [tables] = await connection.query('SHOW TABLES LIKE \'users\'')
        if (tables.length > 0) {
            console.log('Existing database detected. Skipping schema.sql execution to prevent data loss.')
            await connection.query('INSERT INTO migrations_log (migration_name) VALUES ("baseline")')
            console.log('Baseline marked as applied for existing database.')
        } else {
            console.log('Applying baseline schema for new database...')
            const schemaPath = path.join(__dirname, '../database/schema.sql')
            const schemaSql = fs.readFileSync(schemaPath, 'utf8')
            if (schemaSql.trim()) {
                await connection.query(schemaSql)
                await connection.query('INSERT INTO migrations_log (migration_name) VALUES ("baseline")')
                console.log('Baseline schema applied successfully.')
            }
        }
    }

    const migrationsDir = path.join(__dirname, '../migrations')
    if (!fs.existsSync(migrationsDir)) fs.mkdirSync(migrationsDir)

    const files = fs
        .readdirSync(migrationsDir)
        .filter((f) => f.endsWith('.sql') && !f.endsWith('.rollback.sql'))
        .sort()

    for (const file of files) {
        const [existing] = await connection.query('SELECT * FROM migrations_log WHERE migration_name = ?', [file])
        if (existing.length === 0) {
            console.log(`Applying migration: ${file}...`)
            const migrationPath = path.join(migrationsDir, file)
            const migrationSql = fs.readFileSync(migrationPath, 'utf8')
            if (migrationSql.trim()) {
                await connection.query(migrationSql)
                await connection.query('INSERT INTO migrations_log (migration_name) VALUES (?)', [file])
                console.log(`Migration ${file} applied successfully.`)
            }
        }
    }
    console.log('All UP migrations completed.')
}

async function handleRollback(connection) {
    console.log('Running Rollback...')

    const [rows] = await connection.query('SELECT * FROM migrations_log ORDER BY id DESC LIMIT 1')
    if (rows.length === 0) {
        console.log('No migrations found to rollback.')
        return
    }

    const lastMigration = rows[0].migration_name
    if (lastMigration === 'baseline') {
        console.warn('Cannot rollback baseline schema automatically. Please handle manually if needed.')
        return
    }

    const rollbackFile = lastMigration.replace('.sql', '.rollback.sql')
    const rollbackPath = path.join(__dirname, '../migrations', rollbackFile)

    if (fs.existsSync(rollbackPath)) {
        console.log(`Rolling back migration: ${lastMigration} using ${rollbackFile}...`)
        const rollbackSql = fs.readFileSync(rollbackPath, 'utf8')
        if (rollbackSql.trim()) {
            await connection.query(rollbackSql)
            await connection.query('DELETE FROM migrations_log WHERE id = ?', [rows[0].id])
            console.log(`Rollback ${lastMigration} completed successfully.`)
        }
    } else {
        console.error(`Rollback failed: Corresponding rollback file ${rollbackFile} not found in migrations/ folder.`)
    }
}

migrate()
