import * as dotenv from 'dotenv';
dotenv.config();

import dotenvFlow from 'dotenv-flow';
dotenvFlow.config();

import pool from '../src/config/database.js';

async function deleteUserByEmail() {
    const email = process.argv[2];

    if (!email) {
        console.error('Error: Please provide the email address of the user to delete.');
        console.log('Usage: node script/deleteUser.js <email>');
        process.exit(1);
    }

    try {
        console.log(`Searching for user with email: ${email}...`);
        const [users] = await pool.query('SELECT id, publicId, firstName, lastName, email, role, plan FROM users WHERE email = ?', [email]);

        if (users.length === 0) {
            console.error(`Error: User with email "${email}" not found.`);
            process.exit(1);
        }

        const user = users[0];
        console.log('User Found:');
        console.log(`- ID: ${user.id}`);
        console.log(`- Public ID: ${user.publicId}`);
        console.log(`- Name: ${user.firstName} ${user.lastName}`);
        console.log(`- Email: ${user.email}`);
        console.log(`- Role: ${user.role}`);
        console.log(`- Plan: ${user.plan}`);

        console.log('\nDeleting user from the database...');
        console.log('(Foreign keys with ON DELETE CASCADE will automatically delete all associated data like accounts, transactions, budgets, settings, etc.)');

        const [result] = await pool.query('DELETE FROM users WHERE id = ?', [user.id]);

        if (result.affectedRows > 0) {
            console.log(`\nSuccess: User "${email}" has been completely deleted from the database.`);
            console.log(`Affected rows: ${result.affectedRows}`);
        } else {
            console.log('\nNo rows were deleted.');
        }

    } catch (error) {
        console.error('An error occurred while deleting the user:', error.message);
    } finally {
        await pool.end();
        process.exit(0);
    }
}

deleteUserByEmail();
