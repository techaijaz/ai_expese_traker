import * as dotenv from 'dotenv';
dotenv.config();

import dotenvFlow from 'dotenv-flow';
dotenvFlow.config();

import pool from '../src/config/database.js';

async function truncateUsersTable() {
    try {
        console.log('Disabling foreign key checks...');
        await pool.query('SET FOREIGN_KEY_CHECKS = 0;');

        console.log('Truncating users table...');
        await pool.query('TRUNCATE TABLE users;');

        console.log('Enabling foreign key checks...');
        await pool.query('SET FOREIGN_KEY_CHECKS = 1;');

        console.log('Successfully truncated users table.');
    } catch (err) {
        console.error('Error truncating users table:', err);
    } finally {
        await pool.end();
        process.exit();
    }
}

truncateUsersTable();
