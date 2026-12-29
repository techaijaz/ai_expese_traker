import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

describe('Account API Integration & BOLA Checks', () => {
    let findAccountSpy
    let updateAccountSpy
    let deleteAccountSpy
    let findUserSpy
    let verifyTokenSpy

    const mockUserA = { id: 'user-a', firstName: 'User', lastName: 'A', email: 'a@test.com', role: 'user' }
    const mockUserB = { id: 'user-b', firstName: 'User', lastName: 'B', email: 'b@test.com', role: 'user' }

    beforeEach(() => {
        jest.clearAllMocks()
        findAccountSpy = jest.spyOn(databaseService, 'findAccountById')
        updateAccountSpy = jest.spyOn(databaseService, 'updateAccount')
        deleteAccountSpy = jest.spyOn(databaseService, 'deleteAccount')
        findUserSpy = jest.spyOn(databaseService, 'findUserById')
        verifyTokenSpy = jest.spyOn(quiker, 'verifyToken')
    })

    afterAll(async () => {
        jest.restoreAllMocks()
        await pool.end()
    })

    const setupAuth = (user) => {
        verifyTokenSpy.mockReturnValue({ userId: user.id })
        findUserSpy.mockResolvedValue(user)
    }

    describe('BOLA (Broken Object Level Authorization) Protection', () => {
        test('should prevent User B from updating User A\'s account', async () => {
            // User B is logged in
            setupAuth(mockUserB)

            // Account belongs to User A
            const accountId = '550e8400-e29b-41d4-a716-446655440000'

            // Mock findAccountById to return null when User B tries to access User A's account
            // In our implementation, findAccountById(id, userId) ensures ownership
            findAccountSpy.mockImplementation((id, uid) => {
                if (id === accountId && uid === mockUserA.id) return Promise.resolve({ publicId: accountId })
                return Promise.resolve(null)
            })

            const response = await request(app)
                .patch(`/api/v1/accounts/${accountId}`)
                .set('Cookie', ['accessToken=mock-token'])
                .send({ name: 'Hacked Name' })

            expect(response.statusCode).toBe(404)
            expect(response.body.message).toBe('Account not found')
            expect(updateAccountSpy).not.toHaveBeenCalled()
        })

        test('should prevent User B from deleting User A\'s account', async () => {
            setupAuth(mockUserB)
            const accountId = '550e8400-e29b-41d4-a716-446655440001'

            findAccountSpy.mockImplementation((id, uid) => {
                if (id === accountId && uid === mockUserA.id) return Promise.resolve({ publicId: accountId })
                return Promise.resolve(null)
            })

            const response = await request(app).delete(`/api/v1/accounts/${accountId}`).set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(404)
            expect(deleteAccountSpy).not.toHaveBeenCalled()
        })
    })

    describe('Account Lifecycle', () => {
        test('should not double balance when backfilling opening balance on edit', async () => {
            setupAuth(mockUserA)
            const accountId = '550e8400-e29b-41d4-a716-446655440002'

            findAccountSpy.mockResolvedValue({
                publicId: accountId,
                type: 'BANK',
                name: 'KOTAK',
                balance: 50000
            })

            jest.spyOn(databaseService, 'findTransactionByTitle').mockResolvedValue(null)
            jest.spyOn(databaseService, 'getOrCreateOpeningBalanceCategory').mockResolvedValue({ id: 1 })
            const backfillSpy = jest.spyOn(databaseService, 'backfillOpeningBalanceTransaction').mockResolvedValue({})
            const createTransactionSpy = jest.spyOn(databaseService, 'createTransaction')

            updateAccountSpy.mockImplementation((id, uid, fields) => {
                expect(fields.balance).toBeUndefined()
                return Promise.resolve({ publicId: accountId, balance: 50000, name: 'KOTAK', type: 'BANK' })
            })

            const response = await request(app)
                .patch(`/api/v1/accounts/${accountId}`)
                .set('Cookie', ['accessToken=mock-token'])
                .send({ name: 'KOTAK', balance: 50000 })

            expect(response.statusCode).toBe(200)
            expect(backfillSpy).toHaveBeenCalled()
            expect(createTransactionSpy).not.toHaveBeenCalled()
            expect(updateAccountSpy).toHaveBeenCalled()
        })

        test('should retrieve all accounts for authenticated user', async () => {
            setupAuth(mockUserA)
            const getAccountsSpy = jest.spyOn(databaseService, 'getAccountsByUserId').mockResolvedValue([{ publicId: 'acc-1', name: 'Savings' }])

            const response = await request(app).get('/api/v1/accounts').set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(200)
            expect(response.body.data).toHaveLength(1)
            expect(response.body.data[0].id).toBe('acc-1') // id is the public UUID
            expect(response.body.data[0]).not.toHaveProperty('publicId') // internal field name is not exposed
            expect(getAccountsSpy).toHaveBeenCalledWith(mockUserA.id)
        })

        test('should preserve usage-weighted account order from service', async () => {
            setupAuth(mockUserA)
            jest.spyOn(databaseService, 'getAccountsByUserId').mockResolvedValue([
                { publicId: 'acc-kotak', name: 'Kotak' },
                { publicId: 'acc-cash', name: 'CASH' }
            ])

            const response = await request(app).get('/api/v1/accounts').set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(200)
            expect(response.body.data.map((a) => a.name)).toEqual(['Kotak', 'CASH'])
        })
    })
})
