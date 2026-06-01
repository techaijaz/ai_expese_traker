import dotenv from 'dotenv';
dotenv.config();
import db from './src/config/database.js';

async function checkDb() {
    try {
        const [cols] = await db.query('SHOW COLUMNS FROM settings');
        console.log("settings cols:", cols.map(c => `${c.Field}: ${c.Type}`));
        process.exit(0);
    } catch(e) {
        console.error(e);
        process.exit(1);
    }
}
checkDb();
