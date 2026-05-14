import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

describe('Formal Loan API BOLA Checks', () => {
    let getLoanDetailsSpy
    let findUserSpy
    let verifyTokenSpy

    const _mockUserA = { id: 'user-a', firstName: 'User', lastName: 'A', email: 'a@test.com', role: 'user', plan: 'pro' }
    const mockUserB = { id: 'user-b', firstName: 'User', lastName: 'B', email: 'b@test.com', role: 'user', plan: 'pro' }

    beforeEach(() => {
        jest.clearAllMocks()
        getLoanDetailsSpy = jest.spyOn(databaseService, 'getFormalLoanDetails')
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
        test("should prevent User B from viewing User A's formal loan details", async () => {
            setupAuth(mockUserB)

            const loanId = '550e8400-e29b-41d4-a716-446655440000'
            getLoanDetailsSpy.mockResolvedValue(null)

            const response = await request(app).get(`/api/v1/formal-loans/${loanId}`).set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(404)
            expect(response.body.message).toBe('Loan not found')
        })

        test("should prevent User B from paying EMI for User A's formal loan", async () => {
            setupAuth(mockUserB)

            const scheduleId = '550e8400-e29b-41d4-a716-446655440001'
            const accountId = '550e8400-e29b-41d4-a716-446655440002'

            const payEMISpy = jest.spyOn(databaseService, 'payFormalLoanEMI').mockRejectedValue(new Error('Installment not found'))

            const response = await request(app)
                .post('/api/v1/formal-loans/pay-emi')
                .set('Cookie', ['accessToken=mock-token'])
                .send({ scheduleId, accountId })

            expect(response.statusCode).toBe(404)
            expect(payEMISpy).toHaveBeenCalledWith(mockUserB.id, scheduleId, accountId)
        })

        test("should prevent User B from prepaying User A's formal loan", async () => {
            setupAuth(mockUserB)

            const loanId = '550e8400-e29b-41d4-a716-446655440003'
            const _prepaySpy = jest.spyOn(databaseService, 'prepayFormalLoan').mockRejectedValue(new Error('Loan not found'))

            const response = await request(app)
                .post('/api/v1/formal-loans/prepay')
                .set('Cookie', ['accessToken=mock-token'])
                .send({ loanId, amount: 5000, accountId: '550e8400-e29b-41d4-a716-446655440004', date: new Date() })

            expect(response.statusCode).toBe(404)
        })
    })
})
