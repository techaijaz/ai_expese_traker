import { jest } from '@jest/globals'

// Mock variables must be prefixed with 'mock' and accessible in the mock factory
const mockPayload = {
    email: 'newgoogle@example.com',
    name: 'Google User',
    sub: 'google-id-123',
    picture: 'http://picture.url'
}

const mockVerifyIdToken = jest.fn().mockResolvedValue({
    getPayload: () => mockPayload
})

jest.unstable_mockModule('google-auth-library', () => {
    return {
        OAuth2Client: jest.fn().mockImplementation(() => {
            return {
                verifyIdToken: mockVerifyIdToken
            }
        })
    }
})

// Import these after mocking
const { describe, test, expect, beforeEach, afterAll } = await import('@jest/globals')
const { default: request } = await import('supertest')
const { default: app } = await import('../src/app.js')
const { default: databaseService } = await import('../src/service/databaseService.js')
const { default: pool } = await import('../src/config/database.js')

describe('Google Login API Integration Tests', () => {
    let findUserSpy
    let registerUserSpy
    let updateUserSpy
    let _setDefaultDataSpy
    let _findUserSettingsSpy
    let _getAccountsSpy
    let _getCategoriesSpy

    beforeEach(() => {
        jest.clearAllMocks()
        findUserSpy = jest.spyOn(databaseService, 'findUserByEmail')
        registerUserSpy = jest.spyOn(databaseService, 'registerUser')
        updateUserSpy = jest.spyOn(databaseService, 'updateUser')
        _setDefaultDataSpy = jest.spyOn(databaseService, 'setDefaultData').mockResolvedValue({})
        _findUserSettingsSpy = jest.spyOn(databaseService, 'findUserSettings').mockResolvedValue({})
        _getAccountsSpy = jest.spyOn(databaseService, 'getAccountsByUserId').mockResolvedValue([])
        _getCategoriesSpy = jest.spyOn(databaseService, 'getCategoriesByUserId').mockResolvedValue([])
    })

    afterAll(async () => {
        jest.restoreAllMocks()
        await pool.end()
    })

    test('should register a new user successfully via Google', async () => {
        mockVerifyIdToken.mockResolvedValueOnce({
            getPayload: () => ({
                email: 'newgoogle@example.com',
                name: 'Google User',
                sub: 'google-id-123',
                picture: 'http://picture.url'
            })
        })

        findUserSpy.mockResolvedValue(null)
        registerUserSpy.mockResolvedValue({
            id: 'new-id',
            email: 'newgoogle@example.com',
            role: 'user',
            onboardingDone: 0,
            isAccountConfirmed: 1
        })
        updateUserSpy.mockResolvedValue({})

        const response = await request(app).post('/api/v1/users/google-login').send({ credential: 'valid-token' })

        expect(response.statusCode).toBe(200)
        expect(response.body.success).toBe(true)
        expect(response.body.data.user.email).toBe('newgoogle@example.com')
        expect(registerUserSpy).toHaveBeenCalled()

        const registrationData = registerUserSpy.mock.calls[0][0]
        expect(registrationData.isAccountConfirmed).toBe(1)
        expect(registrationData.googleId).toBe('google-id-123')
    })

    test('should login existing user and update status if needed', async () => {
        mockVerifyIdToken.mockResolvedValueOnce({
            getPayload: () => ({
                email: 'existing@example.com',
                name: 'Existing User',
                sub: 'google-id-456',
                picture: 'http://picture.url'
            })
        })

        const existingUser = {
            id: 'existing-id',
            email: 'existing@example.com',
            role: 'user',
            isAccountConfirmed: 0,
            onboardingDone: 1,
            googleId: null
        }

        findUserSpy.mockResolvedValue(existingUser)
        updateUserSpy.mockResolvedValue({})

        const response = await request(app).post('/api/v1/users/google-login').send({ credential: 'valid-token' })

        expect(response.statusCode).toBe(200)
        expect(response.body.success).toBe(true)
        expect(updateUserSpy).toHaveBeenCalledWith(
            'existing-id',
            expect.objectContaining({
                isAccountConfirmed: 1,
                googleId: 'google-id-456'
            })
        )
    })

    test('should return 422 if credential is missing', async () => {
        const response = await request(app).post('/api/v1/users/google-login').send({})

        expect(response.statusCode).toBe(422)
        expect(response.body.success).toBe(false)
    })

    test('should return 500 if Google token verification fails', async () => {
        mockVerifyIdToken.mockRejectedValueOnce(new Error('Invalid token'))

        const response = await request(app).post('/api/v1/users/google-login').send({ credential: 'invalid-token' })

        expect(response.statusCode).toBe(500)
        expect(response.body.success).toBe(false)
        expect(response.body.message).toContain('Invalid token')
    })
})
