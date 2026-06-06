import { v4 as uuidv4 } from 'uuid';
import pool from './src/config/database.js';
import splitEventModel from './src/model/splitEventModel.js';
import splitMemberModel from './src/model/splitMemberModel.js';

async function run() {
    try {
        const userId = uuidv4(); // Mock user ID

        console.log('Creating event...');
        const eventData = {
            name: 'Test Event',
            created_by: userId,
            admin: userId,
            status: 'active'
        };
        const event = await splitEventModel.create(eventData);
        console.log('Event created:', event);

        console.log('Adding member...');
        const memberData = {
            event_id: event.publicId,
            user_id: userId,
            status: 'accepted'
        };
        const member = await splitMemberModel.addMember(memberData);
        console.log('Member added:', member);

        process.exit(0);
    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
}

run();
