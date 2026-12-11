import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import loanModel from '../src/model/loanModel.js'
import assetModel from '../src/model/assetModel.js'
import partyModel from '../src/model/partyModel.js'
import pool from '../src/config/database.js'

// A zone that is neither the server's (UTC) nor a developer's, so the shift has to come from the request
const NEW_YORK = '-300'

const signIn = () => {
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: 'user-1' })
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue({ id: 'user-1', role: 'user' })
}

const get = (url, offset) => {
    const call = request(app).get(url).set('Cookie', ['accessToken=mock-token'])
    return offset ? call.set('X-Tz-Offset', offset) : call
}

const reports = () => {
    signIn()
    jest.spyOn(databaseService, 'getSettingsByUserId').mockResolvedValue({})
    jest.spyOn(databaseService, 'getTotals').mockResolvedValue({ totalBalance: 0 })
    return jest.spyOn(databaseService, 'getReportSummary').mockResolvedValue({ income: 0, expense: 0, savings: 0 })
}

describe('a day belongs to the person, not to the server', () => {
    beforeEach(() => jest.restoreAllMocks())

    test('the list asks for the days of the person’s own clock', async () => {
        signIn()
        const find = jest.spyOn(databaseService, 'getTransactionsByUserId').mockResolvedValue([])
        jest.spyOn(databaseService, 'countTransactions').mockResolvedValue(0)

        await get('/api/v1/transactions?dateFrom=2026-12-01T00:00:00&dateTo=2026-12-31T23:59:59', NEW_YORK).expect(200)

        const { dateFrom, dateTo } = find.mock.calls[0][1]
        expect(dateFrom.toISOString()).toBe('2026-12-01T05:00:00.000Z')
        expect(dateTo.toISOString()).toBe('2027-01-01T04:59:59.000Z')
    })

    test('the totals cover the same days as the list', async () => {
        const summary = reports()

        const response = await get('/api/v1/reports/overview?period=custom&startDate=2026-12-01&endDate=2026-12-31', NEW_YORK).expect(200)

        const [, start, end] = summary.mock.calls[0]
        expect(start.toISOString()).toBe('2026-12-01T05:00:00.000Z')
        expect(end.toISOString()).toBe('2027-01-01T04:59:59.000Z')
        expect(response.body.data.period.current.start).toBe('2026-12-01 00:00:00')
    })
})

test('without the offset the days are read as before', async () => {
    jest.restoreAllMocks()
    const summary = reports()

    await get('/api/v1/reports/overview?period=custom&startDate=2026-12-01&endDate=2026-12-31').expect(200)

    expect(summary.mock.calls[0][1]).toBe('2026-12-01 00:00:00')
})

describe('what a period is compared with', () => {
    beforeEach(() => jest.restoreAllMocks())

    test.each([
        ['the first days of a month', '2025-03-01', '2025-03-11', '2025-02-01 00:00:00', '2025-02-11 23:59:59'],
        ['days past the end of a shorter month', '2025-03-01', '2025-03-30', '2025-02-01 00:00:00', '2025-02-28 23:59:59'],
        ['the first part of a year', '2025-01-01', '2025-03-11', '2024-01-01 00:00:00', '2024-03-11 23:59:59'],
        ['a whole month', '2025-04-01', '2025-04-30', '2025-03-01 00:00:00', '2025-03-31 23:59:59'],
        ['any other ten days', '2025-03-05', '2025-03-14', '2025-02-23 00:00:00', '2025-03-04 23:59:59']
    ])('%s', async (_name, from, to, prevStart, prevEnd) => {
        reports()

        const response = await get(`/api/v1/reports/overview?period=custom&startDate=${from}&endDate=${to}`).expect(200)

        expect(response.body.data.period.previous).toEqual({ start: prevStart, end: prevEnd })
    })
})

const connect = (answer = () => []) => {
    const connection = {
        query: jest.fn(async (sql) => [answer(sql)]),
        beginTransaction: jest.fn(),
        commit: jest.fn(),
        rollback: jest.fn(),
        release: jest.fn()
    }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
    return connection
}

const books = (old, answer) => {
    connect(answer)
    jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue({ id: 9, publicId: 'tx', amount: '100.00', accountId: 1, targetAccountId: null, title: 'x', date: new Date(), ...old })
    jest.spyOn(accountModel, 'findByIdInternal').mockImplementation(async (id) => ({ id, publicId: `acc-${id}`, type: 'BANK', balance: 1000, isActive: 1 }))
    jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue({ balance: 0 })
    jest.spyOn(transactionModel, 'update').mockResolvedValue(true)
    jest.spyOn(transactionModel, 'findById').mockResolvedValue({})
    jest.spyOn(transactionModel, 'deleteInternal').mockResolvedValue(true)
    jest.spyOn(loanModel, 'deleteByTransactionIdInternal').mockResolvedValue()
    jest.spyOn(assetModel, 'deleteByTransactionId').mockResolvedValue()
    jest.spyOn(partyModel, 'findByIdInternal').mockResolvedValue({ id: 5 })
    jest.spyOn(partyModel, 'updateNetDebtInternal').mockResolvedValue(true)
}

describe('changing the type of an entry', () => {
    beforeEach(() => jest.restoreAllMocks())

    test('a transfer turned into an expense forgets the other account', async () => {
        books({ type: 'transfer', targetAccountId: 2 })

        await databaseService.updateTransaction(9, 'user-1', { type: 'expense' })

        expect(transactionModel.update.mock.calls[0][2]).toMatchObject({ targetAccountId: null })
    })

    test('a loan turned into an expense forgets the person', async () => {
        books({ type: 'debt', debtType: 'LENT', partyId: 5 })

        await databaseService.updateTransaction(9, 'user-1', { type: 'expense' })

        expect(transactionModel.update.mock.calls[0][2]).toMatchObject({ partyId: null, debtType: null })
        expect(partyModel.updateNetDebtInternal.mock.calls[0].slice(0, 3)).toEqual([5, 'user-1', -100])
    })
})

describe('deleting a payment of a running loan', () => {
    beforeEach(() => jest.restoreAllMocks())
    afterAll(async () => {
        await pool.end()
    })

    const emi = (sql) => (sql.includes('FROM loan_schedules') ? [{ id: 7, loanId: 4, installmentNo: 3, principalComponent: '80.00' }] : [])
    const writes = (connection, table) => connection.query.mock.calls.filter(([sql]) => sql.includes(`UPDATE ${table}`))

    test('an EMI gives the money back and makes the instalment due again', async () => {
        books({ type: 'repayment', debtType: 'REPAY_OUT', title: 'EMI Payment - HDFC (Inst#3)' }, emi)
        const connection = await pool.getConnection()

        const result = await databaseService.deleteTransaction(9, 'user-1')

        expect(result).toEqual({ success: true, reopenedEmi: 3 })
        expect(accountModel.updateBalanceInternal.mock.calls[0].slice(0, 3)).toEqual([1, 'user-1', '100.00'])
        const [[instalment, instalmentValues]] = writes(connection, 'loan_schedules')
        expect(instalment).toMatch(/status = 'PENDING', transactionId = NULL, paidAt = NULL/)
        expect(instalmentValues).toEqual([7, 'user-1'])
        const [[loan, loanValues]] = writes(connection, 'formal_loans')
        expect(loan).toMatch(/outstandingBalance = outstandingBalance \+ \?, status = 'ACTIVE'/)
        expect(loanValues).toEqual(['80.00', 4, 'user-1'])
    })

    test('a prepayment is refused and no money moves', async () => {
        books({ type: 'repayment', debtType: 'REPAY_OUT', title: 'Prepayment - HDFC' }, (sql) => (sql.includes('CONCAT') ? [{ 1: 1 }] : []))

        await expect(databaseService.deleteTransaction(9, 'user-1')).rejects.toMatchObject({ clientStatus: 409 })

        expect(accountModel.updateBalanceInternal).not.toHaveBeenCalled()
        expect(transactionModel.deleteInternal).not.toHaveBeenCalled()
    })

    test('any other entry is deleted and no loan is touched', async () => {
        books({ type: 'expense' })
        const connection = await pool.getConnection()

        const result = await databaseService.deleteTransaction(9, 'user-1')

        expect(result).toEqual({ success: true })
        expect(transactionModel.deleteInternal).toHaveBeenCalled()
        expect([...writes(connection, 'loan_schedules'), ...writes(connection, 'formal_loans')]).toEqual([])
    })
})
