import dotenv from 'dotenv';
dotenv.config({ path: './backend/.env' });
import db from './backend/src/config/database.js';

async function checkDb() {
    try {
        const [tables] = await db.query('SHOW TABLES');
        console.log("Tables:", tables.map(t => Object.values(t)[0]));

        if (tables.some(t => Object.values(t)[0] === 'manual_payments')) {
            const [cols] = await db.query('SHOW COLUMNS FROM manual_payments');
            console.log("manual_payments cols:", cols.map(c => c.Field));
        }
        if (tables.some(t => Object.values(t)[0] === 'payments')) {
            const [cols] = await db.query('SHOW COLUMNS FROM payments');
            console.log("payments cols:", cols.map(c => c.Field));
        }
        process.exit(0);
    } catch(e) {
        console.error(e);
        process.exit(1);
    }
}
checkDb();
