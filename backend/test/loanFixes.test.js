import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import formalLoanModel from '../src/model/formalLoanModel.js'
import loanScheduleModel from '../src/model/loanScheduleModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const call = (method, path, body) => request(app)[method](`/api/v1${path}`).set('Cookie', ['accessToken=t']).set('X-Tz-Offset', '330').send(body)

const connection = (answer = () => [[]]) => {
    const conn = { query: jest.fn(async (sql) => answer(sql)), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(conn)
    return conn
}
const loanRow = (over = {}) => ({
    id: 9, publicId: ID, userId: 'user-a', bankName: 'HDFC', loanType: 'CAR', principal: '500000.00', interestRate: '8.50', tenureMonths: 60,
    startDate: new Date(2026, 0, 31), emiAmount: '10258.27', totalRepayment: '615496.20', totalInterest: '115496.20',
    outstandingBalance: '500000.00', associatedAccountId: null, status: 'ACTIVE', isDeleted: 0, createdAt: new Date(2026, 0, 1), ...over
})
const body = { bankName: 'HDFC', loanType: 'CAR', principal: 120000, interestRate: 8, tenureMonths: 12, startDate: '2026-01-05' }

beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
})
afterAll(async () => {
    jest.restoreAllMocks()
    await pool.end()
})

describe('Bank loan amounts are money: two places and a ceiling', () => {
    test('the principal and the rate are rounded to paise before a schedule is built', async () => {
        const create = jest.spyOn(databaseService, 'createFormalLoan').mockResolvedValue({ publicId: ID })
        const res = await call('post', '/formal-loans', { ...body, principal: 120000.456, interestRate: 8.456 })
        expect(res.statusCode).toBe(201)
        expect(create.mock.calls[0][1]).toMatchObject({ principal: 120000.46, interestRate: 8.46 })
    })

    test('an amount no column can hold is refused, not a server error', async () => {
        jest.spyOn(databaseService, 'createFormalLoan').mockResolvedValue({ publicId: ID })
        expect((await call('post', '/formal-loans', { ...body, principal: 1e13 })).statusCode).toBe(422)
        expect((await call('post', '/formal-loans/prepay', { loanId: ID, amount: 1e13, accountId: ID, date: '2026-01-05' })).statusCode).toBe(422)
        expect((await call('post', '/formal-loans/simulate-prepayment', { loanId: ID, extraAmount: 1e13 })).statusCode).toBe(422)
    })

    test('a prepayment and a simulation are rounded too', async () => {
        const prepay = jest.spyOn(databaseService, 'prepayFormalLoan').mockResolvedValue({})
        const simulate = jest.spyOn(databaseService, 'simulateFormalLoanPrepayment').mockResolvedValue({})
        await call('post', '/formal-loans/prepay', { loanId: ID, amount: 100.456, accountId: ID, date: '2026-01-05' })
        await call('post', '/formal-loans/simulate-prepayment', { loanId: ID, extraAmount: 200.456 })
        expect(prepay.mock.calls[0][1].amount).toBe(100.46)
        expect(simulate.mock.calls[0][2]).toBe(200.46)
    })

    test('a day that does not exist is refused', async () => {
        jest.spyOn(databaseService, 'createFormalLoan').mockResolvedValue({ publicId: ID })
        expect((await call('post', '/formal-loans', { ...body, startDate: '2026-02-31' })).statusCode).toBe(422)
        expect((await call('post', '/formal-loans', { ...body, startDate: '2026-02-28' })).statusCode).toBe(201)
    })

    test('a repeating payment cannot start on a day that does not exist either', async () => {
        const res = await call('post', '/recurring', { title: 'Rent', amount: 100, type: 'EXPENSE', frequency: 'MONTHLY', startDate: '2099-02-31', accountId: ID, categoryId: ID })
        expect(res.statusCode).toBe(422)
    })
})

describe('Lending to or borrowing from a person', () => {
    const lend = { partyId: ID, accountId: ID, amount: 100.456, type: 'LENT', date: '2026-01-05' }

    test('the amount is rounded and limited like an entry, and no row ids come back', async () => {
        jest.spyOn(databaseService, 'findPartyById').mockResolvedValue({ id: 4, name: 'Ravi' })
        const create = jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({
            transaction: { id: 77, userId: 1, accountId: 3, partyId: 4, publicId: ID, amount: 100.46, title: 'Lent to Ravi' },
            updatedAccounts: []
        })
        const res = await call('post', '/loans', lend)
        expect(res.statusCode).toBe(201)
        expect(create.mock.calls[0][0].amount).toBe(100.46)
        for (const key of ['id', 'userId', 'accountId', 'partyId']) expect(res.body.data.transaction).not.toHaveProperty(key)
        expect((await call('post', '/loans', { ...lend, amount: 1e13 })).statusCode).toBe(422)
    })
})

describe('Paying an EMI', () => {
    const installment = (no) => ({ id: 70 + no, publicId: ID, loanId: 9, installmentNo: no, emiAmount: '10258.30', principalComponent: '10186.10', status: 'PENDING', transactionId: null, dueDate: '2030-12-31' })

    test('only the next EMI in order can be paid', async () => {
        connection((sql) => {
            if (sql.startsWith('SELECT * FROM loan_schedules')) return [[installment(3)]]
            if (sql.startsWith('SELECT publicId FROM formal_loans')) return [[{ publicId: ID }]]
            if (sql.includes('AS earlier')) return [[{ earlier: 2 }]]
            return [[]]
        })
        jest.spyOn(formalLoanModel, 'findById').mockResolvedValue(loanRow())
        const pay = jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({ transaction: { id: 5 }, updatedAccounts: [] })

        const res = await call('post', '/formal-loans/pay-emi', { scheduleId: ID, accountId: ID })

        expect(res.statusCode).toBe(400)
        expect(res.body.message).toMatch(/order|earlier|first/i)
        expect(pay).not.toHaveBeenCalled()
    })
})

describe('Deleting an EMI entry', () => {
    test('is refused while a later EMI is still paid, so the schedule keeps no gap', async () => {
        jest.spyOn(databaseService, 'getPopulatedTransaction').mockResolvedValue({ publicId: ID })
        connection((sql) => (sql.includes('AS later') ? [[{ later: 1 }]] : [[]]))
        jest.spyOn((await import('../src/model/transactionModel.js')).default, 'findByPublicIdInternal').mockResolvedValue({ id: 5 })
        jest.spyOn((await import('../src/model/transactionModel.js')).default, 'findByIdInternal').mockResolvedValue({ id: 5, type: 'repayment', title: 'EMI Payment - HDFC (Inst#1)', accountId: 3, amount: '100.00', debtType: 'REPAY_OUT' })
        jest.spyOn(loanScheduleModel, 'findByTransactionIdInternal').mockResolvedValue({ id: 71, loanId: 9, installmentNo: 1, principalComponent: '90.00' })
        const res = await call('delete', `/transactions/${ID}`)
        expect(res.statusCode).toBe(409)
        expect(res.body.message).toMatch(/later/i)
    })
})

describe('One bank loan name at a time', () => {
    beforeEach(() => jest.spyOn(formalLoanModel, 'create').mockImplementation(async (data) => ({ id: 9, publicId: ID, ...data })))

    test('a new loan cannot take the name of one that is still running, whatever the case', async () => {
        const conn = connection((sql) => (sql.includes('AS same') ? [[{ same: 1 }]] : [[]]))
        const res = await call('post', '/formal-loans', { ...body, bankName: 'hdfc' })
        expect(res.statusCode).toBe(409)
        expect(res.body.message).toMatch(/already have a loan named/i)
        expect(conn.query.mock.calls.find(([sql]) => sql.includes('AS same'))[0]).toMatch(/LOWER|COLLATE|bankName/i)
    })

    test('a rename to a taken name is refused, but keeping its own name is fine', async () => {
        jest.spyOn(formalLoanModel, 'findByPublicIdInternal').mockResolvedValue(loanRow())
        jest.spyOn(formalLoanModel, 'findById').mockResolvedValue(loanRow())
        jest.spyOn(formalLoanModel, 'updateInternal').mockResolvedValue(true)
        const terms = { loanType: 'CAR', principal: 500000, interestRate: 8.5, tenureMonths: 60, startDate: '2026-01-31' }

        connection((sql) => (sql.includes('AS same') ? [[{ same: 1 }]] : sql.includes('COUNT(*)') ? [[{ booked: 0, prepaid: 0, backdated: 0 }]] : [[]]))
        const taken = await call('patch', `/formal-loans/${ID}`, { bankName: 'ICICI', ...terms })
        expect(taken.statusCode).toBe(409)

        connection((sql) => (sql.includes('AS same') ? [[{ same: 1 }]] : sql.includes('COUNT(*)') ? [[{ booked: 0, prepaid: 0, backdated: 0 }]] : [[]]))
        const kept = await call('patch', `/formal-loans/${ID}`, { bankName: 'HDFC', ...terms })
        expect(kept.statusCode).toBe(200)
    })
})

describe('Whether a loan\'s terms can still change', () => {
    test('the server says so, from the same check that refuses the edit', async () => {
        jest.spyOn(formalLoanModel, 'findById').mockResolvedValue(loanRow())
        jest.spyOn(loanScheduleModel, 'findByLoanIdInternal').mockResolvedValue([])
        jest.spyOn(pool, 'query').mockImplementation(async (sql) => (sql.includes('AS prepaid') ? [[{ prepaid: 1 }]] : sql.includes('AS booked') ? [[{ booked: 0 }]] : [[]]))
        const res = await call('get', `/formal-loans/${ID}`)
        expect(res.statusCode).toBe(200)
        expect(res.body.data.loan.termsLocked).toBe(true)
    })
})

describe('Editing a loan that was added with its past EMIs paid', () => {
    const terms = { bankName: 'HDFC', loanType: 'CAR', principal: 500000, interestRate: 8.5, tenureMonths: 60, startDate: '2026-01-31' }

    test('saying so again does not also mark an EMI that fell due since', async () => {
        connection((sql) => (sql.includes('AS backdated') ? [[{ backdated: 3 }]] : sql.includes('AS alreadyPast') ? [[{ alreadyPast: 5 }]] : sql.includes('COUNT(*)') ? [[{ booked: 0, prepaid: 0 }]] : [[]]))
        jest.spyOn(formalLoanModel, 'findByPublicIdInternal').mockResolvedValue(loanRow())
        jest.spyOn(formalLoanModel, 'findById').mockResolvedValue(loanRow())
        jest.spyOn(formalLoanModel, 'updateInternal').mockResolvedValue(true)
        const bulk = jest.spyOn(loanScheduleModel, 'bulkCreate').mockResolvedValue([])

        const res = await call('patch', `/formal-loans/${ID}`, { ...terms, pastPaid: true })

        expect(res.statusCode).toBe(200)
        expect(bulk).not.toHaveBeenCalled()
    })
})

describe('Prepayments belong to the loan that was live when they were made', () => {
    test('the lock on a loan\'s terms only counts prepayments made since it was added', async () => {
        jest.spyOn(formalLoanModel, 'findById').mockResolvedValue(loanRow())
        jest.spyOn(loanScheduleModel, 'findByLoanIdInternal').mockResolvedValue([])
        const query = jest.spyOn(pool, 'query').mockImplementation(async () => [[{ prepaid: 0, booked: 0 }]])
        await call('get', `/formal-loans/${ID}`)
        const [sql, params] = query.mock.calls.find(([q]) => q.includes('AS prepaid'))
        expect(sql).toMatch(/createdAt >= \?/)
        expect(params).toContainEqual(loanRow().createdAt)
    })

    test('a prepayment is recognised only against a loan added before it', async () => {
        const made = new Date(2026, 5, 1)
        const conn = { query: jest.fn(async () => [[]]) }
        await formalLoanModel.isPrepayment({ type: 'repayment', title: 'Prepayment - HDFC', createdAt: made }, 'user-a', conn)
        const [sql, params] = conn.query.mock.calls[0]
        expect(sql).toMatch(/createdAt <= \?/)
        expect(params).toContain(made)
    })
})
