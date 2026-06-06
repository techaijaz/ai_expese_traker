import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import pool from '../src/config/database.js'

describe('User Authentication API', () => {
    let findUserSpy
    let registerUserSpy

    beforeEach(() => {
        jest.clearAllMocks()
        // Use spyOn instead of jest.mock for ESM compatibility in this setup
        findUserSpy = jest.spyOn(databaseService, 'findUserByEmail')
        registerUserSpy = jest.spyOn(databaseService, 'registerUser')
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
                email: 'testqa@aiexpenser.com', 
                password: 'hashed-password', 
                isAccountConfirmed: 0 
            })

            const response = await request(app).post('/api/v1/users/login').send({ email: 'testqa@aiexpenser.com', password: 'Password@123' })

            expect(response.statusCode).toBe(403)
            expect(response.body.message).toContain('verify your email')

            compareSpy.mockRestore()
        })
    })
})
