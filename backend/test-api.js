import jwt from 'jsonwebtoken';
import config from './src/config/config.js';
import { v4 as uuidv4 } from 'uuid';

async function test() {
    const userId = 'cc375747-621a-4898-880e-15e731e1311a'; // any id
    const token = jwt.sign({ userId, email: 'test@example.com', publicId: userId }, config.JWT_SECRET, { expiresIn: '1h' });
    
    try {
        const response = await fetch('http://localhost:8080/api/v1/split-events', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                name: 'API Test Event'
            })
        });
        const data = await response.text();
        console.log('Status:', response.status);
        console.log('Data:', data);
    } catch (err) {
        console.error('Error:', err);
    }
}

test();
