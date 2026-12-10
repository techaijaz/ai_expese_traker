import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import pool from '../src/config/database.js'

describe('User Authentication API', () => {
    let findUserSpy
    let registerUserSpy
    let findByTokenSpy
    let updateUserSpy

    beforeEach(() => {
        jest.clearAllMocks()
        // Use spyOn instead of jest.mock for ESM compatibility in this setup
        findUserSpy = jest.spyOn(databaseService, 'findUserByEmail')
        registerUserSpy = jest.spyOn(databaseService, 'registerUser')
        findByTokenSpy = jest.spyOn(databaseService, 'findUserByConfirmationTokenAndCode')
        updateUserSpy = jest.spyOn(databaseService, 'updateUser')
    })

    afterAll(async () => {
        jest.restoreAllMocks()
        await pool.end()
    })

    describe('POST /api/v1/register', () => {
        const userData = {
            firstName: 'Test',
            lastName: 'User',
            email: 'test@example.com',
            phone: '911234567890',
            password: 'Password@123',
            consent: 1
        }

        test('should register a new user successfully', async () => {
            findUserSpy.mockResolvedValue(null)
            registerUserSpy.mockResolvedValue({
                id: 'uuid-123',
                email: 'test@example.com',
                role: 'user'
            })

            const response = await request(app).post('/api/v1/users/register').send(userData)

            expect(response.statusCode).toBe(201)
            expect(response.body.success).toBe(true)
            expect(response.body.data.email).toBe('test@example.com')
        })

        test('should return 422 if user already exists', async () => {
            findUserSpy.mockResolvedValue({ id: 'existing-id' })

            const response = await request(app).post('/api/v1/users/register').send(userData)

            expect(response.statusCode).toBe(422)
            expect(response.body.success).toBe(false)
        })
    })

    describe('POST /api/v1/users/login', () => {
        test('should return 401 for non-existent user', async () => {
            findUserSpy.mockResolvedValue(null)

            const response = await request(app).post('/api/v1/users/login').send({ email: 'wrong@example.com', password: 'Password@123' })

            expect(response.statusCode).toBe(401)
        })

        test('should return 403 for unverified user (TC_AUTH_EX_03)', async () => {
            // Mock quiker.comparePassword since it will be called
            const quiker = await import('../src/util/quiker.js')
            const compareSpy = jest.spyOn(quiker.default, 'comparePassword').mockResolvedValue(true)

            findUserSpy.mockResolvedValue({ 
                id: 'unverified-id', 
                email: 'testqa@capistat.com', 
                password: 'hashed-password', 
                isAccountConfirmed: 0 
            })

            const response = await request(app).post('/api/v1/users/login').send({ email: 'testqa@capistat.com', password: 'Password@123' })

            expect(response.statusCode).toBe(403)
            expect(response.body.message).toContain('verify your email')

            compareSpy.mockRestore()
        })

        test('should return 200 and auth user for verified user (TC_AUTH_EX_05)', async () => {
            const quiker = await import('../src/util/quiker.js')
            const compareSpy = jest.spyOn(quiker.default, 'comparePassword').mockResolvedValue(true)
            const tokenSpy = jest.spyOn(quiker.default, 'genrateToken').mockReturnValue('fake-jwt-token')

            findUserSpy.mockResolvedValue({ 
                id: 'verified-new-id',
                publicId: 'pub-id-123',
                email: 'testqa@capistat.com', 
                password: 'hashed-password', 
                isAccountConfirmed: 1,
                onboardingDone: 0,
                firstName: 'John',
                lastName: 'Doe',
                role: 'user'
            })

            const response = await request(app).post('/api/v1/users/login').send({ email: 'testqa@capistat.com', password: 'Password@123' })

            expect(response.statusCode).toBe(200)
            expect(response.body.success).toBe(true)
            expect(response.body.data.user.onboardingDone).toBe(0)
            expect(response.body.data.user.firstName).toBe('John')

            compareSpy.mockRestore()
            tokenSpy.mockRestore()
        })
    })

    describe('DELETE /api/v1/users/me', () => {
        test('should require authentication', async () => {
            const response = await request(app).delete('/api/v1/users/me').send({ password: 'Password@123' })

            expect(response.statusCode).toBe(401)
        })
    })

    describe('POST /api/v1/users/refresh-token', () => {
        test('should accept the refresh token from the body (mobile app)', async () => {
            const spy = jest.spyOn(databaseService, 'getRefreshToken').mockResolvedValue(null)

            const response = await request(app).post('/api/v1/users/refresh-token').send({ refreshToken: 'from-app' })

            expect(spy).toHaveBeenCalledWith('from-app')
            expect(response.statusCode).toBe(401)
        })
    })

    describe('GET /api/v1/users/confirmation/:token', () => {
        test('should confirm user account successfully', async () => {
            const mockUser = {
                id: 'uuid-123',
                publicId: 'pub-uuid-123',
                email: 'test@example.com',
                firstName: 'Test',
                isAccountConfirmed: 0
            }
            findByTokenSpy.mockResolvedValue(mockUser)
            updateUserSpy.mockResolvedValue(true)

            // We use the email service so we need to mock it as well to avoid real emails during tests
            const emailService = (await import('../src/service/emailService.js')).default
            const emailSpy = jest.spyOn(emailService, 'sendEmail').mockResolvedValue(true)

            const response = await request(app).put('/api/v1/users/confirmation/123e4567-e89b-12d3-a456-426614174000?code=123456')

            expect(response.statusCode).toBe(200)
            expect(response.body.success).toBe(true)
            expect(updateUserSpy).toHaveBeenCalledWith('uuid-123', { isAccountConfirmed: 1 })

            emailSpy.mockRestore()
        })

        test('should return 422 for invalid token or code', async () => {
            findByTokenSpy.mockResolvedValue(null)

            const response = await request(app).put('/api/v1/users/confirmation/123e4567-e89b-12d3-a456-426614174001?code=000000')

            expect(response.statusCode).toBe(422)
            expect(response.body.success).toBe(false)
            expect(response.body.message).toContain('Invalid account confirmation')
        })

        test('should return 200 if account already verified', async () => {
            findByTokenSpy.mockResolvedValue({
                id: 'uuid-123',
                isAccountConfirmed: 1
            })

            const response = await request(app).put('/api/v1/users/confirmation/123e4567-e89b-12d3-a456-426614174000?code=123456')

            expect(response.statusCode).toBe(200)
            expect(updateUserSpy).not.toHaveBeenCalled()
        })
    })
})
