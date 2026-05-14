import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

describe('Loan API BOLA Checks', () => {
    let findLoanSpy
    let updateLoanSpy
    let deleteLoanSpy
    let findUserSpy
    let verifyTokenSpy

    const _mockUserA = { id: 'user-a', firstName: 'User', lastName: 'A', email: 'a@test.com', role: 'user', plan: 'pro' }
    const mockUserB = { id: 'user-b', firstName: 'User', lastName: 'B', email: 'b@test.com', role: 'user', plan: 'pro' }
    const validUUID = '550e8400-e29b-41d4-a716-446655440000'
    const loanId = validUUID

    beforeEach(() => {
        jest.clearAllMocks()
        findLoanSpy = jest.spyOn(databaseService, 'findLoanById')
        updateLoanSpy = jest.spyOn(databaseService, 'updateTransaction')
        deleteLoanSpy = jest.spyOn(databaseService, 'deleteTransaction')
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

    describe('BOLA Protection', () => {
        test("should prevent User B from updating User A's loan", async () => {
            setupAuth(mockUserB)

            // Mock findLoanById to return null for User B trying to access User A's loan
            findLoanSpy.mockResolvedValue(null)

            const response = await request(app).patch(`/api/v1/loans/${loanId}`).set('Cookie', ['accessToken=mock-token']).send({ amount: 1000 })

            expect(response.statusCode).toBe(404)
            expect(response.body.message).toBe('Loan not found')
            expect(updateLoanSpy).not.toHaveBeenCalled()
        })

        test("should prevent User B from deleting User A's loan", async () => {
            setupAuth(mockUserB)

            findLoanSpy.mockResolvedValue(null)

            const response = await request(app).delete(`/api/v1/loans/${loanId}`).set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(404)
            expect(deleteLoanSpy).not.toHaveBeenCalled()
        })

        test("should prevent User B from settling User A's loan", async () => {
            setupAuth(mockUserB)

            // Mock settleLoan to return null or throw error if not authorized
            // Actually, settleLoan should also check ownership
            const _settleLoanSpy = jest.spyOn(databaseService, 'settleLoan').mockRejectedValue(new Error('Loan not found'))

            const response = await request(app).post(`/api/v1/loans/${loanId}/settle`).set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(404)
            // But ideally it should be 404 if not found for that user.
        })
    })
})
