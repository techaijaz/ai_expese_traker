import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

describe('Transaction API Integration & BOLA Checks', () => {
    let findTransactionSpy
    let updateTransactionSpy
    let deleteTransactionSpy
    let findUserSpy
    let verifyTokenSpy

    const mockUserA = { id: 'user-a', firstName: 'User', lastName: 'A', email: 'a@test.com', role: 'user', plan: 'pro' }
    const mockUserB = { id: 'user-b', firstName: 'User', lastName: 'B', email: 'b@test.com', role: 'user', plan: 'pro' }

    const validUUID = '550e8400-e29b-41d4-a716-446655440000'
    const otherValidUUID = '550e8400-e29b-41d4-a716-446655440001'

    beforeEach(() => {
        jest.clearAllMocks()
        findTransactionSpy = jest.spyOn(databaseService, 'getPopulatedTransaction')
        updateTransactionSpy = jest.spyOn(databaseService, 'updateTransaction')
        deleteTransactionSpy = jest.spyOn(databaseService, 'deleteTransaction')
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
        test("should prevent User B from updating User A's transaction", async () => {
            setupAuth(mockUserB)

            // Mock getPopulatedTransaction to return null for User B trying to access User A's data
            findTransactionSpy.mockResolvedValue(null)

            const response = await request(app).patch(`/api/v1/transactions/${validUUID}`).set('Cookie', ['accessToken=mock-token']).send({
                title: 'Hacked Transaction',
                amount: 100,
                type: 'expense',
                accountId: otherValidUUID,
                categoryId: otherValidUUID,
                date: new Date().toISOString()
            })

            expect(response.statusCode).toBe(404)
            expect(updateTransactionSpy).not.toHaveBeenCalled()
        })

        test("should prevent User B from deleting User A's transaction", async () => {
            setupAuth(mockUserB)

            // Mock getPopulatedTransaction to return null for User B
            findTransactionSpy.mockResolvedValue(null)

            const response = await request(app).delete(`/api/v1/transactions/${validUUID}`).set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(404)
            expect(deleteTransactionSpy).not.toHaveBeenCalled()
        })
    })

    describe('Transaction Lifecycle', () => {
        test('should retrieve transactions for authenticated user', async () => {
            setupAuth(mockUserA)
            const getTransactionsSpy = jest
                .spyOn(databaseService, 'getTransactionsByUserId')
                .mockResolvedValue([{ publicId: validUUID, title: 'Lunch', amount: 15.5 }])
            jest.spyOn(databaseService, 'countTransactions').mockResolvedValue(1)

            const response = await request(app).get('/api/v1/transactions').set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(200)
            expect(response.body.data.transactions).toHaveLength(1)
            expect(getTransactionsSpy).toHaveBeenCalledWith(mockUserA.id, expect.any(Object))
        })

        test('should create a new transaction', async () => {
            setupAuth(mockUserA)
            const _createTransactionSpy = jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({
                transaction: { publicId: validUUID },
                updatedAccounts: []
            })
            findTransactionSpy.mockResolvedValue({ publicId: validUUID, title: 'Salary', amount: 5000 })

            const response = await request(app).post('/api/v1/transactions').set('Cookie', ['accessToken=mock-token']).send({
                title: 'Salary',
                amount: 5000,
                type: 'income',
                accountId: otherValidUUID,
                categoryId: otherValidUUID,
                date: new Date().toISOString()
            })

            expect(response.statusCode).toBe(201)
            expect(response.body.data.transaction.title).toBe('Salary')
        })

        test('should update a transaction and return updatedAccounts', async () => {
            setupAuth(mockUserA)

            const mockUpdatedTransaction = { publicId: validUUID, title: 'Updated Lunch', amount: 20.0 }
            const mockUpdatedAccounts = [{ publicId: otherValidUUID, balance: 1000 }]

            // First call for existence check, second call for returning the populated data
            findTransactionSpy.mockResolvedValueOnce({ publicId: validUUID, userId: mockUserA.id }).mockResolvedValueOnce(mockUpdatedTransaction)

            updateTransactionSpy.mockResolvedValue({
                transaction: mockUpdatedTransaction,
                updatedAccounts: mockUpdatedAccounts
            })

            const response = await request(app)
                .patch(`/api/v1/transactions/${validUUID}`)
                .set('Cookie', ['accessToken=mock-token'])
                .send({ title: 'Updated Lunch', amount: 20.0 })

            expect(response.statusCode).toBe(200)
            expect(response.body.data.transaction.title).toBe('Updated Lunch')
            expect(response.body.data.updatedAccounts).toEqual(mockUpdatedAccounts)
            expect(updateTransactionSpy).toHaveBeenCalled()
        })

        test('should handle update from debt to expense type', async () => {
            setupAuth(mockUserA)

            const mockUpdatedTransaction = { publicId: validUUID, title: 'Lunch', amount: 20.0, type: 'expense' }
            const mockUpdatedAccounts = [{ publicId: otherValidUUID, balance: 950 }]

            findTransactionSpy
                .mockResolvedValueOnce({ publicId: validUUID, userId: mockUserA.id, type: 'debt' })
                .mockResolvedValueOnce(mockUpdatedTransaction)

            updateTransactionSpy.mockResolvedValue({
                transaction: mockUpdatedTransaction,
                updatedAccounts: mockUpdatedAccounts
            })

            const response = await request(app)
                .patch(`/api/v1/transactions/${validUUID}`)
                .set('Cookie', ['accessToken=mock-token'])
                .send({ type: 'expense', amount: 20.0 })

            expect(response.statusCode).toBe(200)
            expect(response.body.data.transaction.type).toBe('expense')
            expect(updateTransactionSpy).toHaveBeenCalled()
        })
    })
})
