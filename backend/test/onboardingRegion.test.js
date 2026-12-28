import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'
import userModel from '../src/model/userModel.js'
import settingsModel from '../src/model/settingsModel.js'

const user = { id: 7, publicId: 'uuid-7', email: 'a@example.com', role: 'user', onboardingDone: 0 }
const preferences = { language: 'en', currency: 'USD', dateFormat: 'MM/DD/YYYY', theme: 'light', accentColor: 'orange', fiscalYear: 'JAN-DEC' }

let userUpdate
let settingsUpdate
beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
    // the real setupOnboardingData runs; only the database underneath is faked
    jest.spyOn(pool, 'getConnection').mockResolvedValue({ beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release: () => {} })
    jest.spyOn(userModel, 'lockOnboarding').mockResolvedValue(false)
    jest.spyOn(databaseService, 'setDefaultData').mockResolvedValue()
    settingsUpdate = jest.spyOn(settingsModel, 'update').mockResolvedValue({})
    userUpdate = jest.spyOn(userModel, 'update').mockResolvedValue({})
})
afterAll(() => pool.end())

const complete = (prefs) => request(app).post('/api/v1/onboarding/complete').set('Authorization', 'Bearer x').send({ preferences: prefs, account: null })

describe('onboarding saves the country and time zone', () => {
    test('on the user, not in the settings row', async () => {
        const res = await complete({ ...preferences, country: 'US', timezone: 'America/New_York' })

        expect(res.statusCode).toBe(200)
        expect(userUpdate.mock.calls[0][1]).toMatchObject({ country: 'US', timezone: 'America/New_York', onboardingDone: 1 })
        expect(settingsUpdate.mock.calls[0][1]).toEqual(preferences)
    })

    test('an older app that sends neither still finishes, and leaves them empty', async () => {
        const res = await complete(preferences)

        expect(res.statusCode).toBe(200)
        expect(userUpdate.mock.calls[0][1]).not.toHaveProperty('country')
        expect(userUpdate.mock.calls[0][1]).not.toHaveProperty('timezone')
    })

    test('a made-up country code is refused', async () => {
        const res = await complete({ ...preferences, country: 'Narnia', timezone: 'UTC' })

        expect(res.statusCode).toBe(422)
    })
})
