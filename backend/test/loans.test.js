import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import formalLoanModel from '../src/model/formalLoanModel.js'
import loanScheduleModel from '../src/model/loanScheduleModel.js'
import loanUtils from '../src/util/loanUtils.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const call = (method, path, body) => request(app)[method](`/api/v1${path}`).set('Cookie', ['accessToken=t']).set('X-Tz-Offset', '330').send(body)
const sum = (rows, key) => Math.round(rows.reduce((s, r) => s + r[key], 0) * 100) / 100

/** A pooled connection; `answer(sql)` gives what each query returns. */
const connection = (answer = () => [[]]) => {
    const conn = { query: jest.fn(async (sql) => answer(sql)), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(conn)
    return conn
}

const loanRow = (over = {}) => ({
    id: 9, publicId: ID, userId: 'user-a', bankName: 'HDFC', loanType: 'CAR', principal: '500000.00', interestRate: '8.50', tenureMonths: 60,
    startDate: new Date(2026, 0, 31), emiAmount: '10258.27', totalRepayment: '615496.20', totalInterest: '115496.20',
    outstandingBalance: '500000.00', associatedAccountId: null, status: 'ACTIVE', isDeleted: 0, ...over
})

beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
})

afterAll(async () => {
    jest.restoreAllMocks()
    await pool.end()
})

describe('An EMI schedule', () => {
    test('keeps a loan from the 31st on each month end', () => {
        const rows = loanUtils.generateAmortizationSchedule(500000, 8.5, 60, '2026-01-31')
        expect(rows.slice(0, 4).map((r) => r.dueDate)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'])
    })

    test.each([
        [500000, 8.5, 60],
        [250000, 10.5, 36],
        [2500000, 9, 240],
        [100000, 0, 7]
    ])('pays back exactly %d, ending at zero', (principal, rate, months) => {
        const rows = loanUtils.generateAmortizationSchedule(principal, rate, months, '2026-01-05')
        expect(rows).toHaveLength(months)
        expect(sum(rows, 'principalComponent')).toBe(principal)
        expect(rows.at(-1).remainingBalance).toBe(0)
    })

    test('after a prepayment keeps the EMI, ends sooner, and keeps the loan\'s dates', () => {
        const rows = loanUtils.recalculateScheduleAfterPrepayment(100000, 12, 10000, '2026-01-31', 4)
        expect(rows[0]).toMatchObject({ installmentNo: 4, dueDate: '2026-04-30' })
        expect(sum(rows, 'principalComponent')).toBe(100000)
        expect(rows.length).toBeLessThan(12)
    })
})

describe('Adding a bank loan', () => {
    const body = { bankName: 'HDFC', loanType: 'CAR', principal: 120000, interestRate: 0, tenureMonths: 12, startDate: '2026-01-05' }
    let bulk

    beforeEach(() => {
        connection()
        jest.spyOn(formalLoanModel, 'create').mockImplementation(async (data) => ({ id: 9, publicId: ID, ...data }))
        bulk = jest.spyOn(loanScheduleModel, 'bulkCreate').mockResolvedValue([])
        jest.spyOn(databaseService, 'createTransaction')
    })

    test('counts EMIs before today as paid when asked, and takes no money for them', async () => {
        jest.useFakeTimers({ now: new Date('2026-12-11T06:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] })
        const res = await call('post', '/formal-loans', { ...body, pastPaid: true })
        jest.useRealTimers()

        expect(res.statusCode).toBe(201)
        const schedule = bulk.mock.calls[0][2]
        // January to December 5th are past; the 12th, on 5 Dec, too
        expect(schedule.filter((r) => r.status === 'PAID')).toHaveLength(12)
        expect(res.body.data).toMatchObject({ outstandingBalance: 0, status: 'CLOSED', principal: 120000 })
        expect(res.body.data).not.toHaveProperty('id')
        expect(res.body.data).not.toHaveProperty('userId')
        expect(databaseService.createTransaction).not.toHaveBeenCalled()
    })

    test('leaves every EMI due when they were not paid yet', async () => {
        const res = await call('post', '/formal-loans', body)
        expect(bulk.mock.calls[0][2].every((r) => r.status === 'PENDING')).toBe(true)
        expect(res.body.data).toMatchObject({ outstandingBalance: 120000, status: 'ACTIVE' })
    })

    test('refuses an inactive account', async () => {
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue({ id: 3, name: 'Old wallet', isActive: 0 })
        const res = await call('post', '/formal-loans', { ...body, associatedAccountId: ID })
        expect(res.statusCode).toBe(400)
        expect(res.body.message).toBe('Old wallet is inactive')
    })
})

describe('Editing a bank loan', () => {
    const same = { bankName: 'HDFC Bank', loanType: 'CAR', principal: 500000, interestRate: 8.5, tenureMonths: 60, startDate: '2026-01-31' }

    test('renames it after EMIs were paid, and its prepayments follow the name', async () => {
        const conn = connection((sql) => (sql.includes('COUNT(*) AS') ? [[{ booked: 3, prepaid: 0, backdated: 0 }]] : [[]]))
        jest.spyOn(formalLoanModel, 'findByPublicIdInternal').mockResolvedValue(loanRow())
        jest.spyOn(formalLoanModel, 'findById').mockResolvedValue(loanRow({ bankName: 'HDFC Bank' }))
        const update = jest.spyOn(formalLoanModel, 'updateInternal').mockResolvedValue(true)

        const res = await call('patch', `/formal-loans/${ID}`, same)

        expect(res.statusCode).toBe(200)
        expect(update.mock.calls[0][2]).toMatchObject({ bankName: 'HDFC Bank' })
        expect(update.mock.calls[0][2]).not.toHaveProperty('emiAmount')
        const rename = conn.query.mock.calls.find(([sql]) => sql.startsWith('UPDATE transactions SET title'))
        expect(rename[1]).toEqual(['Prepayment - HDFC Bank', 'user-a', 'Prepayment - HDFC'])
    })

    describe('when its account was deleted', () => {
        const OTHER = '660e8400-e29b-41d4-a716-446655440001'
        beforeEach(() => {
            connection((sql) => (sql.includes('COUNT(*) AS') ? [[{ booked: 3, prepaid: 0, backdated: 0 }]] : [[]]))
            jest.spyOn(formalLoanModel, 'findByPublicIdInternal').mockResolvedValue(loanRow({ associatedAccountId: 3 }))
            jest.spyOn(formalLoanModel, 'findById').mockResolvedValue(loanRow({ bankName: 'HDFC Bank' }))
            jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue(null)
            jest.spyOn(accountModel, 'findByIdInternal').mockResolvedValue({ id: 3, publicId: ID, name: 'Gone', isDeleted: 1 })
        })

        test('a rename keeps the link it has', async () => {
            const update = jest.spyOn(formalLoanModel, 'updateInternal').mockResolvedValue(true)
            const res = await call('patch', `/formal-loans/${ID}`, { ...same, associatedAccountId: ID })
            expect(res.statusCode).toBe(200)
            expect(update.mock.calls[0][2]).toMatchObject({ associatedAccountId: 3 })
        })

        test('another account that is gone is still refused', async () => {
            const res = await call('patch', `/formal-loans/${ID}`, { ...same, associatedAccountId: OTHER })
            expect(res.statusCode).toBe(400)
            expect(res.body.message).toBe('Account not found')
        })
    })

    test('refuses new terms once EMIs were paid here', async () => {
        connection((sql) => (sql.includes('COUNT(*) AS') ? [[{ booked: 3, prepaid: 0, backdated: 0 }]] : [[]]))
        jest.spyOn(formalLoanModel, 'findByPublicIdInternal').mockResolvedValue(loanRow())
        const update = jest.spyOn(formalLoanModel, 'updateInternal')

        const res = await call('patch', `/formal-loans/${ID}`, { ...same, interestRate: 9 })

        expect(res.statusCode).toBe(400)
        expect(res.body.message).toMatch(/already recorded here/)
        expect(update).not.toHaveBeenCalled()
    })
})

describe('Editing a bank loan after a prepayment', () => {
    test('keeps its terms, so the prepaid money is not forgotten', async () => {
        connection((sql) => {
            if (sql.includes('AS booked')) return [[{ booked: 0 }]]
            if (sql.includes('AS prepaid')) return [[{ prepaid: 1 }]]
            if (sql.includes('AS backdated')) return [[{ backdated: 0 }]]
            return [[]]
        })
        jest.spyOn(formalLoanModel, 'findByPublicIdInternal').mockResolvedValue(loanRow())
        const bulk = jest.spyOn(loanScheduleModel, 'bulkCreate')

        const res = await call('patch', `/formal-loans/${ID}`, { bankName: 'HDFC', loanType: 'CAR', principal: 400000, interestRate: 8.5, tenureMonths: 60, startDate: '2026-01-31' })

        expect(res.statusCode).toBe(400)
        expect(bulk).not.toHaveBeenCalled()
    })

    test('marks the past EMIs of an older loan paid when asked, with nothing paid here yet', async () => {
        connection((sql) => (sql.includes('AS backdated') ? [[{ backdated: 10 }]] : sql.includes('COUNT(*)') ? [[{ booked: 0, prepaid: 0 }]] : [[]]))
        jest.spyOn(formalLoanModel, 'findByPublicIdInternal').mockResolvedValue(loanRow())
        jest.spyOn(formalLoanModel, 'findById').mockResolvedValue(loanRow())
        jest.spyOn(formalLoanModel, 'updateInternal').mockResolvedValue(true)
        const bulk = jest.spyOn(loanScheduleModel, 'bulkCreate').mockResolvedValue([])

        await call('patch', `/formal-loans/${ID}`, { bankName: 'HDFC', loanType: 'CAR', principal: 500000, interestRate: 8.5, tenureMonths: 60, startDate: '2026-01-31', pastPaid: true })

        expect(bulk.mock.calls[0][2].filter((r) => r.status === 'PAID').length).toBeGreaterThan(0)
    })
})

describe('Paying an EMI', () => {
    test('the last one closes the loan', async () => {
        const installment = { id: 70, publicId: ID, loanId: 9, installmentNo: 60, emiAmount: '10258.30', principalComponent: '10186.10', status: 'PENDING', transactionId: null, dueDate: '2030-12-31' }
        connection((sql) => {
            if (sql.startsWith('SELECT * FROM loan_schedules')) return [[installment]]
            if (sql.startsWith('SELECT publicId FROM formal_loans')) return [[{ publicId: ID }]]
            if (sql.includes('AS pending')) return [[{ pending: 0 }]]
            return [[]]
        })
        jest.spyOn(formalLoanModel, 'findById').mockResolvedValue(loanRow({ outstandingBalance: '0.02' }))
        jest.spyOn(formalLoanModel, 'updateBalanceInternal').mockResolvedValue()
        jest.spyOn(loanScheduleModel, 'markAsPaidInternal').mockResolvedValue()
        jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({ transaction: { id: 5 }, updatedAccounts: [] })
        const update = jest.spyOn(formalLoanModel, 'updateInternal').mockResolvedValue(true)

        const res = await call('post', '/formal-loans/pay-emi', { scheduleId: ID, accountId: ID })

        expect(res.statusCode).toBe(200)
        expect(update).toHaveBeenCalledWith(9, 'user-a', { status: 'CLOSED', outstandingBalance: 0 }, expect.anything())
    })
})

describe('Bank loans as the app sees them', () => {
    test('carry numbers, not text, so totals add up', async () => {
        jest.spyOn(pool, 'query').mockResolvedValue([
            [loanRow({ acc_publicId: ID, acc_name: 'HDFC Savings', acc_gone: 1, nextDueDate: new Date(2026, 11, 31), emisLeft: 49 }), loanRow({ outstandingBalance: '200000.00', nextDueDate: null, emisLeft: 0 })]
        ])
        const res = await call('get', '/formal-loans')
        const [a, b] = res.body.data
        expect(a.outstandingBalance + b.outstandingBalance).toBe(700000)
        expect(a).toMatchObject({ startDate: '2026-01-31', interestRate: 8.5, nextDueDate: '2026-12-31', emisLeft: 49, associatedAccountId: { id: ID, name: 'HDFC Savings', deleted: true } })
        expect(a).not.toHaveProperty('userId')
    })
})

describe('Lending to a person', () => {
    test('names them in the entry', async () => {
        jest.spyOn(databaseService, 'findPartyById').mockResolvedValue({ publicId: ID, name: 'Asha' })
        const create = jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({ transaction: { publicId: 'tx' }, updatedAccounts: [] })

        await call('post', '/loans', { partyId: ID, accountId: ID, amount: 500, type: 'LENT', date: '2026-12-11T10:00:00' })

        expect(create.mock.calls[0][0].title).toBe('Money lent to Asha')
    })

    test('refuses a person the user does not have', async () => {
        jest.spyOn(databaseService, 'findPartyById').mockResolvedValue(null)
        const create = jest.spyOn(databaseService, 'createTransaction')

        const res = await call('post', '/loans', { partyId: ID, accountId: ID, amount: 500, type: 'LENT', date: '2026-12-11T10:00:00' })

        expect(res.statusCode).toBe(404)
        expect(create).not.toHaveBeenCalled()
    })
})
