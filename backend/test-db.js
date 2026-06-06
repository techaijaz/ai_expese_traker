import pool from './src/config/database.js';

async function check() {
    try {
        const [rows] = await pool.query('SHOW TABLES LIKE "split%"');
        console.log("Tables:", rows);
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

check();
