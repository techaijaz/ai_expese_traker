import { jest, describe, test, expect, afterEach, afterAll } from '@jest/globals'
import pool from '../src/config/database.js'
import settingsModel from '../src/model/settingsModel.js'
import { validationSettingsBody, validateJoiSchema } from '../src/service/validationService.js'

afterEach(() => jest.restoreAllMocks())
afterAll(() => pool.end())

describe('the net worth goal is gone from settings', () => {
    test('settings are read without the goal columns', async () => {
        const query = jest.spyOn(pool, 'query').mockResolvedValue([[{ publicId: 'p', currency: 'INR' }]])
        await settingsModel.findByUserId(1)

        expect(query.mock.calls[0][0]).not.toMatch(/growthGoalPct|targetAmount|targetDate/)
    })

    test.each(['growthGoalPct', 'targetAmount', 'targetDate'])('a request that still sends %s is refused', (key) => {
        const { error } = validateJoiSchema(validationSettingsBody, { [key]: key === 'targetDate' ? '2030-01-01' : 5 })
        expect(error).toBeTruthy()
    })

    test('the ordinary settings still pass', () => {
        expect(validateJoiSchema(validationSettingsBody, { theme: 'dark', accentColor: 'mint' }).error).toBeFalsy()
    })
})
