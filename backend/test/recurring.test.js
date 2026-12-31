import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import dayjs from 'dayjs'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import recurringModel from '../src/model/recurringModel.js'
import { processRecurringTransactions, todayIn } from '../src/job/recurringJob.js'
import nextOccurrence from '../src/util/nextOccurrence.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'
import logger from '../src/util/logger.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const OTHER = '550e8400-e29b-41d4-a716-446655440001'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const day = (n) => dayjs().add(n, 'day').format('YYYY-MM-DD')
const ymd = (d) => dayjs(d).format('YYYY-MM-DD')

const row = (over = {}) => ({
    id: 7, userId: 'user-a', title: 'Rent', amount: '9000.00', type: 'EXPENSE', frequency: 'MONTHLY', status: 1, entryType: 'auto',
    startDate: '2026-10-05 00:00:00', nextDueDate: '2026-12-05 00:00:00', accountId: 3, toAccountId: null, categoryId: 5, ...over
})

/** A pooled connection whose locked SELECT returns these rows, one per call. */
const lockedRows = (...rows) => {
    const query = jest.fn(async (sql) => (sql.includes('FROM recurring_transactions') ? [[rows.length > 1 ? rows.shift() : rows[0]]] : [[]]))
    jest.spyOn(pool, 'getConnection').mockResolvedValue({ query, beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() })
}

afterAll(async () => {
    jest.restoreAllMocks()
    await pool.end()
})

beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({ updatedAccounts: [] })
    jest.spyOn(recurringModel, 'updateInternal').mockResolvedValue(true)
})

describe('The next date of a repeating payment', () => {
    test('comes back to the 31st after a short month', () => {
        const feb = nextOccurrence('2026-01-31', 'MONTHLY', '2026-01-31')
        expect(ymd(feb)).toBe('2026-02-28')
        expect(ymd(nextOccurrence('2026-01-31', 'MONTHLY', feb))).toBe('2026-03-31')
    })

    test('steps by the frequency', () => {
        expect(ymd(nextOccurrence('2026-01-01', 'QUARTERLY', '2026-01-01'))).toBe('2026-04-01')
        expect(ymd(nextOccurrence('2026-01-01', 'WEEKLY', '2026-01-01'))).toBe('2026-01-08')
    })
})

describe('The automatic job', () => {
    test('books a transfer into its target account', async () => {
        lockedRows(row({ type: 'TRANSFER', toAccountId: 4, nextDueDate: `${day(0)} 00:00:00` }))

        expect(await databaseService.postDueRecurring(7, 'user-a', day(0))).toBe(true)

        expect(databaseService.createTransaction).toHaveBeenCalledWith(
            expect.objectContaining({ type: 'transfer', accountId: 3, targetAccountId: 4, title: '[Auto] Rent' }),
            expect.anything()
        )
    })

    test('books nothing when another run already moved the date on', async () => {
        lockedRows(row({ nextDueDate: `${day(30)} 00:00:00` }))

        expect(await databaseService.postDueRecurring(7, 'user-a', day(0))).toBe(false)
        expect(databaseService.createTransaction).not.toHaveBeenCalled()
    })

    test('catches up every date missed while the server was down', async () => {
        jest.spyOn(databaseService, 'findDueRecurring').mockResolvedValue([{ id: 7, userId: 'user-a', timezone: null }])
        lockedRows(row({ nextDueDate: `${day(-60)} 00:00:00` }), row({ nextDueDate: `${day(-30)} 00:00:00` }), row({ nextDueDate: `${day(1)} 00:00:00` }))

        await processRecurringTransactions()

        expect(databaseService.createTransaction).toHaveBeenCalledTimes(2)
    })

    test('keeps a payment due when the account cannot pay', async () => {
        jest.spyOn(databaseService, 'findDueRecurring').mockResolvedValue([{ id: 7, userId: 'user-a', timezone: null }])
        lockedRows(row({ nextDueDate: `${day(0)} 00:00:00` }))
        databaseService.createTransaction.mockRejectedValue(new Error('Insufficient balance'))
        const error = jest.spyOn(logger, 'error').mockImplementation(() => {})

        await processRecurringTransactions()

        expect(recurringModel.updateInternal).not.toHaveBeenCalled()
        expect(error.mock.calls[0][0]).toMatch('Insufficient balance')
    })

    test('goes by the date where the person lives', () => {
        const now = dayjs('2026-12-10T20:00:00Z')
        expect(todayIn('Asia/Kolkata', now)).toBe('2026-12-11')
        expect(todayIn('America/New_York', now)).toBe('2026-12-10')
        expect(todayIn('Not/AZone', now)).toBe(now.format('YYYY-MM-DD'))
    })
})

describe('Recording a payment by hand', () => {
    test('works for income too', async () => {
        lockedRows(row({ type: 'INCOME', entryType: 'manual' }))

        await databaseService.payRecurring('user-a', ID, '2026-12-05')

        expect(databaseService.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ type: 'income', title: 'Rent' }), expect.anything())
        const [, , change] = recurringModel.updateInternal.mock.calls[0]
        expect(ymd(change.nextDueDate)).toBe('2027-01-05')
    })
})

describe('Recurring API', () => {
    const call = (method, path, body) => request(app)[method](`/api/v1/recurring${path}`).set('Cookie', ['accessToken=t']).send(body)
    const saved = { publicId: ID, type: 'EXPENSE', status: 1, frequency: 'MONTHLY', startDate: '2026-10-05', nextDueDate: day(-40), account: { publicId: ID, name: 'HDFC' } }
    let update

    beforeEach(() => {
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        jest.spyOn(recurringModel, 'findById').mockResolvedValue(saved)
        jest.spyOn(pool, 'getConnection').mockResolvedValue({ query: jest.fn(async () => [[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() })
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue({ id: 3, name: 'HDFC', isActive: 1 })
        update = jest.spyOn(recurringModel, 'update').mockResolvedValue(true)
    })

    test('changing only the amount leaves the dates alone', async () => {
        const res = await call('patch', `/${ID}`, { amount: 9500, title: 'Rent' })

        expect(res.statusCode).toBe(200)
        const [, , change] = update.mock.calls[0]
        expect(change).not.toHaveProperty('nextDueDate')
        expect(change).not.toHaveProperty('startDate')
    })

    test('a new next date also becomes the date counted from', async () => {
        await call('patch', `/${ID}`, { nextDueDate: day(3) })
        expect(update.mock.calls[0][2]).toMatchObject({ nextDueDate: day(3), startDate: day(3) })
    })

    test('refuses a next date in the past', async () => {
        const res = await call('patch', `/${ID}`, { nextDueDate: day(-2) })
        expect(res.statusCode).toBe(422)
        expect(update).not.toHaveBeenCalled()
    })

    test('resuming skips the dates missed while paused', async () => {
        recurringModel.findById.mockResolvedValue({ ...saved, status: 0 })
        jest.spyOn(databaseService, 'findAccountById').mockResolvedValue({ isActive: 1 })

        const res = await call('patch', `/${ID}/toggle`)

        expect(res.statusCode).toBe(200)
        expect(update.mock.calls[0][2].status).toBe(1)
        expect(update.mock.calls[0][2].nextDueDate >= day(0)).toBe(true)
    })

    const body = { title: 'Rent', amount: 9000, type: 'EXPENSE', frequency: 'MONTHLY', startDate: day(0), accountId: ID }

    test('refuses an account the user does not have', async () => {
        accountModel.findByPublicIdInternal.mockResolvedValue(null)
        const create = jest.spyOn(recurringModel, 'create')

        const res = await call('post', '', body)

        expect(res.statusCode).toBe(400)
        expect(res.body.message).toBe('Account not found')
        expect(create).not.toHaveBeenCalled()
    })

    test.each([
        [{ type: 'TRANSFER' }, 'Choose the account the transfer goes to'],
        [{ type: 'TRANSFER', toAccountId: ID }, 'A transfer needs two different accounts']
    ])('refuses a transfer without two accounts', async (over, message) => {
        const res = await call('post', '', { ...body, ...over })
        expect(res.statusCode).toBe(400)
        expect(res.body.message).toBe(message)
    })

    test('creates a transfer between two accounts', async () => {
        accountModel.findByPublicIdInternal.mockImplementation(async (id) => ({ id: id === ID ? 3 : 4, isActive: 1 }))
        const create = jest.spyOn(recurringModel, 'create').mockResolvedValue({})

        const res = await call('post', '', { ...body, type: 'TRANSFER', toAccountId: OTHER })

        expect(res.statusCode).toBe(201)
        expect(create).toHaveBeenCalledWith(expect.objectContaining({ accountId: 3, toAccountId: 4, nextDueDate: day(0) }), expect.anything())
    })

    test('says when there was nothing to delete', async () => {
        jest.spyOn(pool, 'execute').mockResolvedValue([{ affectedRows: 0 }])
        const res = await call('delete', `/${ID}`)
        expect(res.statusCode).toBe(404)
    })
})
