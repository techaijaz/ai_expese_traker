import pool from './src/config/database.js'

async function migrate() {
    console.log('Starting migration...')
    try {
        const connection = await pool.getConnection()
        console.log('Got connection...')
        try {
            await connection.query('ALTER TABLE assets ADD COLUMN transactionId BIGINT')
            console.log('Added transactionId column')
        } catch (e) {
            console.log('Column might already exist:', e.message)
        }
        
        try {
            await connection.query('ALTER TABLE assets ADD FOREIGN KEY (transactionId) REFERENCES transactions(id) ON DELETE SET NULL')
            console.log('Added foreign key')
        } catch (e) {
            console.log('Foreign key might already exist:', e.message)
        }
        
        connection.release()
        console.log('Migration complete.')
        process.exit(0)
    } catch (e) {
        console.error('Migration failed:', e)
        process.exit(1)
    }
}

migrate()
