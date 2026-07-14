import pool from '../src/config/database.js';

async function test() {
    try {
        const [users] = await pool.query('SELECT * FROM users LIMIT 1');
        if (users.length > 0) {
            console.log('User found:', users[0].id, users[0].email);
        } else {
            console.log('No users found. Creating a default user.');
            const [result] = await pool.query('INSERT INTO users (email, password, name, isVerified) VALUES (?, ?, ?, ?)', ['aijaz@example.com', 'password', 'Aijaz', 1]);
            console.log('User created:', result.insertId);
        }
        
        const [categories] = await pool.query('SELECT * FROM categories LIMIT 5');
        console.log('Categories:', categories.map(c => c.name));
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}
test();
