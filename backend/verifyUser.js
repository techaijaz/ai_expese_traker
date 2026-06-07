import * as dotenv from 'dotenv';
dotenv.config();

import databaseService from './src/service/databaseService.js'

async function updateTestUser() {
    try {
        const user = await databaseService.findUserByEmail('testqa@aiexpenser.com')
        if (user) {
            await databaseService.updateUser(user.id, { isAccountConfirmed: 1, onboardingDone: 0 })
            console.log('User updated successfully')
        } else {
            console.log('User not found. Need to register first.')
        }
    } catch (e) {
        console.error(e)
    }
    process.exit(0)
}

updateTestUser()
