import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

describe('Reports API Integration', () => {
    let findUserSpy
    let verifyTokenSpy
    let getReportSummarySpy
    let getReportByCategorySpy
    let getReportTrendSpy
    let getUpcomingTransactionsSpy
    let _getSettingsSpy
    let getTransactionsSpy
    let getTotalsSpy

    const mockUser = { id: 'user-1', firstName: 'Test', lastName: 'User', email: 'test@example.com', role: 'user' }

    beforeEach(() => {
        jest.clearAllMocks()
        findUserSpy = jest.spyOn(databaseService, 'findUserById')
        verifyTokenSpy = jest.spyOn(quiker, 'verifyToken')
        getReportSummarySpy = jest.spyOn(databaseService, 'getReportSummary')
        getReportByCategorySpy = jest.spyOn(databaseService, 'getReportByCategory')
        getReportTrendSpy = jest.spyOn(databaseService, 'getReportTrend')
        getUpcomingTransactionsSpy = jest.spyOn(databaseService, 'getUpcomingTransactions')
        _getSettingsSpy = jest.spyOn(databaseService, 'getSettingsByUserId').mockResolvedValue({ fiscalYear: 'APR-MAR' })
        getTransactionsSpy = jest.spyOn(databaseService, 'getTransactionsByUserId').mockResolvedValue([])
        getTotalsSpy = jest.spyOn(databaseService, 'getTotals').mockResolvedValue({ totalBalance: 5000 })
    })

    afterAll(async () => {
        jest.restoreAllMocks()
        await pool.end()
    })

    const setupAuth = (user) => {
        verifyTokenSpy.mockReturnValue({ userId: user.id })
        findUserSpy.mockResolvedValue(user)
    }

    describe('GET /reports/overview', () => {
        test('should return overview with growth data and total balance', async () => {
            setupAuth(mockUser)
            getReportSummarySpy.mockResolvedValueOnce({ income: 1000, expense: 500, savings: 500 }) // current
            getReportSummarySpy.mockResolvedValueOnce({ income: 800, expense: 400, savings: 400 }) // previous

            const response = await request(app).get('/api/v1/reports/overview?period=monthly').set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(200)
            expect(response.body.data.currentMonth.income).toBe(1000)
            expect(response.body.data.comparison.incomeChange).toBe(25) // (1000-800)/800 * 100
            expect(response.body.data.totalBalance).toBe(5000)
            expect(getReportSummarySpy).toHaveBeenCalledTimes(2)
            expect(getTotalsSpy).toHaveBeenCalledTimes(1)
        })

        test('should handle custom date range and detect custom period', async () => {
            setupAuth(mockUser)
            getReportSummarySpy.mockResolvedValueOnce({ income: 1000, expense: 500, savings: 500 }) // current
            getReportSummarySpy.mockResolvedValueOnce({ income: 800, expense: 400, savings: 400 }) // previous

            const response = await request(app)
                .get('/api/v1/reports/overview?startDate=2024-05-01&endDate=2024-05-31')
                .set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(200)
            // Bounds are inclusive of the whole last day (see getDatesForPeriod)
            expect(response.body.data.period.current.start).toBe('2024-05-01 00:00:00')
            expect(response.body.data.period.current.end).toBe('2024-05-31 23:59:59')
        })

        test('should return 422 for invalid period', async () => {
            setupAuth(mockUser)
            const response = await request(app).get('/api/v1/reports/overview?period=invalid').set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(422)
        })
    })

    describe('GET /reports/categories', () => {
        test('should return category breakdown', async () => {
            setupAuth(mockUser)
            getReportByCategorySpy.mockResolvedValue([{ categoryName: 'Food', totalAmount: 200, percentageOfTotal: 100 }])

            const response = await request(app)
                .get('/api/v1/reports/categories?period=monthly&type=expense')
                .set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(200)
            expect(response.body.data.categories).toHaveLength(1)
            expect(response.body.data.categories[0].categoryName).toBe('Food')
        })
    })

    describe('GET /reports/trend', () => {
        test('should return trend data as an array with month field', async () => {
            setupAuth(mockUser)
            getReportTrendSpy.mockResolvedValue([{ label: '2024-05', income: 100, expense: 50 }])

            const response = await request(app).get('/api/v1/reports/trend?period=monthly&groupBy=month').set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(200)
            expect(Array.isArray(response.body.data)).toBe(true)
            expect(response.body.data[0].month).toBe('2024-05')
            expect(response.body.data[0].income).toBe(100)
        })
    })

    describe('GET /reports/upcoming', () => {
        test('should return upcoming transactions', async () => {
            setupAuth(mockUser)
            getUpcomingTransactionsSpy.mockResolvedValue([{ title: 'Rent', amount: 1200, nextDueDate: '2024-06-01' }])

            const response = await request(app).get('/api/v1/reports/upcoming').set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(200)
            expect(response.body.data).toHaveLength(1)
        })
    })

    describe('GET /reports/recent', () => {
        test('should return recent transactions', async () => {
            setupAuth(mockUser)
            getTransactionsSpy.mockResolvedValue([{ title: 'Lunch', amount: 15 }])

            const response = await request(app).get('/api/v1/reports/recent').set('Cookie', ['accessToken=mock-token'])

            expect(response.statusCode).toBe(200)
            expect(response.body.data).toHaveLength(1)
        })
    })
})
