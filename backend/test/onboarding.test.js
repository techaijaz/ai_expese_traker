import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'
import accountModel from '../src/model/accountModel.js'
import userModel from '../src/model/userModel.js'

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
        }

        test('should complete onboarding successfully', async () => {
            const response = await request(app).post('/api/v1/onboarding/complete').set('Cookie', ['accessToken=mock-token']).send(payload)

            expect(response.statusCode).toBe(200)
            expect(response.body.success).toBe(true)
            // the server drops decimalPlaces: amounts are always two places
            const { decimalPlaces, ...kept } = payload.preferences
            expect(setupOnboardingDataSpy).toHaveBeenCalledWith(mockUser.id, { ...payload, preferences: kept })
        })

        test('should return 422 for invalid preferences', async () => {
            const invalidPayload = { ...payload, preferences: { ...payload.preferences, language: 'invalid' } }
            const response = await request(app).post('/api/v1/onboarding/complete').set('Cookie', ['accessToken=mock-token']).send(invalidPayload)

            expect(response.statusCode).toBe(422)
            expect(response.body.success).toBe(false)
        })
    })

    describe('account rules', () => {
        const preferences = {
            language: 'en',
            currency: 'INR',
            dateFormat: 'DD/MM/YYYY',
            decimalPlaces: 2,
            theme: 'light',
            accentColor: 'orange',
            fiscalYear: 'APR-MAR'
        }
        const send = (account) =>
            request(app).post('/api/v1/onboarding/complete').set('Cookie', ['accessToken=mock-token']).send({ preferences, account })
        const bank = { name: 'HDFC', type: 'BANK', accountNumber: '1234', balance: 100 }

        test('keeps the credit card details', async () => {
            const card = { ...bank, type: 'CREDIT_CARD', creditLimit: 50000, creditCardType: 'VISA', statementDay: 5, dueDay: 25 }

            const response = await send(card)

            expect(response.statusCode).toBe(200)
            expect(setupOnboardingDataSpy.mock.calls[0][1].account).toEqual(card)
        })

        test('accepts a two letter name, like the screen does', async () => {
            expect((await send({ ...bank, name: 'SB' })).statusCode).toBe(200)
        })

        test.each([
            ['a long account number', { accountNumber: '9'.repeat(500) }],
            ['a balance the database cannot hold', { balance: 1e20 }],
            ['statement day 40', { statementDay: 40 }]
        ])('rejects %s', async (_name, change) => {
            expect((await send({ ...bank, ...change })).statusCode).toBe(422)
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

    describe('setupOnboardingData', () => {
        const fakeConnection = (onboardingDone) => ({
            beginTransaction: jest.fn(),
            commit: jest.fn(),
            rollback: jest.fn(),
            release: jest.fn(),
            query: jest.fn().mockResolvedValue([[{ onboardingDone }]])
        })

        test('does nothing when a second request arrives after onboarding is done', async () => {
            setupOnboardingDataSpy.mockRestore()
            const connection = fakeConnection(1)
            jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
            const defaults = jest.spyOn(databaseService, 'setDefaultData').mockResolvedValue({})

            await databaseService.setupOnboardingData('user-123', {})

            expect(connection.query.mock.calls[0][0]).toMatch(/FOR UPDATE/)
            expect(defaults).not.toHaveBeenCalled()
        })

        test('records the amount of a first investment account', async () => {
            setupOnboardingDataSpy.mockRestore()
            jest.spyOn(pool, 'getConnection').mockResolvedValue(fakeConnection(0))
            jest.spyOn(databaseService, 'setDefaultData').mockResolvedValue({})
            jest.spyOn(accountModel, 'countOtherThanCash').mockResolvedValue(0)
            jest.spyOn(userModel, 'update').mockResolvedValue({})
            const create = jest.spyOn(databaseService, 'createAccountWithTransaction').mockResolvedValue({})

            await databaseService.setupOnboardingData('user-123', { account: { name: 'Zerodha', type: 'INVESTMENT', balance: 5000 } })

            expect(create.mock.calls[0][1]).toMatchObject({ investedAmount: 5000, currentAmount: 5000 })
        })
    })
})
