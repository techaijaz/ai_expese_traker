import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

describe('Onboarding API Integration', () => {
    let _findUserSpy
    let setupOnboardingDataSpy
    let _verifyTokenSpy

    const mockUser = { id: 'user-123', publicId: 'uuid-123', email: 'test@example.com', role: 'user', onboardingDone: 0 }

    beforeEach(() => {
        jest.clearAllMocks()
        _findUserSpy = jest.spyOn(databaseService, 'findUserById').mockResolvedValue(mockUser)
        setupOnboardingDataSpy = jest.spyOn(databaseService, 'setupOnboardingData').mockResolvedValue({})
        _verifyTokenSpy = jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: mockUser.id })
    })

    afterAll(async () => {
        jest.restoreAllMocks()
        await pool.end()
    })

    describe('POST /api/v1/onboarding/complete', () => {
        const payload = {
            preferences: {
                language: 'en',
                currency: 'INR',
                dateFormat: 'DD/MM/YYYY',
                decimalPlaces: 2,
                theme: 'dark',
                accentColor: 'lightblue',
                fiscalYear: 'APR-MAR'
            },
            account: {
                name: 'Main Bank',
                type: 'BANK',
                accountNumber: '1234',
                balance: 1000
            },
            activateTrial: 1
        }

        test('should complete onboarding successfully', async () => {
            const response = await request(app).post('/api/v1/onboarding/complete').set('Cookie', ['accessToken=mock-token']).send(payload)

            expect(response.statusCode).toBe(200)
            expect(response.body.success).toBe(true)
            expect(setupOnboardingDataSpy).toHaveBeenCalledWith(mockUser.id, payload)
        })

        test('should return 422 for invalid preferences', async () => {
            const invalidPayload = { ...payload, preferences: { ...payload.preferences, language: 'invalid' } }
            const response = await request(app).post('/api/v1/onboarding/complete').set('Cookie', ['accessToken=mock-token']).send(invalidPayload)

            expect(response.statusCode).toBe(422)
            expect(response.body.success).toBe(false)
        })
    })

    describe('POST /api/v1/onboarding/skip', () => {
        test('should skip onboarding successfully', async () => {
            const response = await request(app).post('/api/v1/onboarding/skip').set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(200)
            expect(response.body.success).toBe(true)
            expect(setupOnboardingDataSpy).toHaveBeenCalledWith(mockUser.id, {})
        })
    })
})
