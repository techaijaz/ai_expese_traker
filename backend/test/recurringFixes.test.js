import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import dayjs from 'dayjs'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import recurringModel from '../src/model/recurringModel.js'
import transactionModel from '../src/model/transactionModel.js'
import nextOccurrence, { oldestKept } from '../src/util/nextOccurrence.js'
import logger from '../src/util/logger.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const day = (n) => dayjs().add(n, 'day').format('YYYY-MM-DD')
const ymd = (d) => dayjs(d).format('YYYY-MM-DD')

const row = (over = {}) => ({
    id: 7, userId: 'user-a', title: 'Rent', amount: '9000.00', type: 'EXPENSE', frequency: 'DAILY', status: 1, entryType: 'auto',
    startDate: `${day(-100)} 00:00:00`, nextDueDate: `${day(-100)} 00:00:00`, accountId: 3, toAccountId: null, categoryId: 5, ...over
})

let conn
const lockedRow = (r) => {
    conn = { query: jest.fn(async (sql) => (sql.includes('FROM recurring_transactions') ? [[r]] : [[]])), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(conn)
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

describe('Which dates a long-stopped rule still books', () => {
    test('keeps the newest 31 dates of a daily rule', () => {
        expect(ymd(oldestKept(day(-100), 'DAILY', day(0), 31))).toBe(day(-30))
    })

    test('keeps the start date itself when fewer dates than the cap are due', () => {
        expect(ymd(oldestKept(day(-5), 'DAILY', day(0), 31))).toBe(day(-5))
    })

    test('counts months from the day it started, so the 31st stays the 31st', () => {
        // due: 31 Jan ... 30 Nov (clamped); the newest 3 start on 30 Sep
        expect(ymd(oldestKept('2026-01-31', 'MONTHLY', '2026-12-05', 3))).toBe('2026-09-30')
    })

    test('books from the cut-off, not from a hundred days ago, and says what it skipped', async () => {
        lockedRow(row())
        const info = jest.spyOn(logger, 'info').mockImplementation(() => {})

        expect(await databaseService.postDueRecurring(7, 'user-a', day(0))).toBe(true)

        expect(ymd(databaseService.createTransaction.mock.calls[0][0].date)).toBe(day(-30))
        expect(info.mock.calls.flat().join(' ')).toMatch(/skipped 70/)
    })

    test('after the jump the rule moves on from the date it booked, so the next run books the next date, not the same one again', async () => {
        lockedRow(row())
        await databaseService.postDueRecurring(7, 'user-a', day(0))
        const [, , change] = recurringModel.updateInternal.mock.calls[0]
        expect(ymd(change.nextDueDate)).toBe(day(-29))
    })

    test('a rule only a few days behind loses nothing', async () => {
        lockedRow(row({ startDate: `${day(-3)} 00:00:00`, nextDueDate: `${day(-3)} 00:00:00` }))
        await databaseService.postDueRecurring(7, 'user-a', day(0))
        expect(ymd(databaseService.createTransaction.mock.calls[0][0].date)).toBe(day(-3))
    })
})

describe('History of a rule', () => {
    test('is found through the rule public id, never a UUID compared with a number', async () => {
        const query = jest.spyOn(pool, 'query').mockResolvedValue([[]])
        await transactionModel.findByRecurringId(ID, 1)
        const [sql, params] = query.mock.calls[0]
        expect(sql).toMatch(/recurring_transactions r ON r\.id = t\.recurringId/)
        expect(sql).toMatch(/r\.publicId = \?/)
        expect(params).toEqual([ID, 1, 1])
    })
})

describe('Recurring API: guards and locks', () => {
    const call = (method, path, body) => request(app)[method](`/api/v1/recurring${path}`).set('Cookie', ['accessToken=t']).send(body)
    const saved = { publicId: ID, type: 'EXPENSE', status: 1, entryType: 'auto', frequency: 'MONTHLY', startDate: '2026-10-05', nextDueDate: day(-40), account: { publicId: ID, name: 'HDFC' } }
    let update

    beforeEach(() => {
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        lockedRow(row())
        jest.spyOn(recurringModel, 'findById').mockResolvedValue(saved)
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue({ id: 3, name: 'HDFC', isActive: 1 })
        jest.spyOn(databaseService, 'findAccountById').mockResolvedValue({ isActive: 1 })
        update = jest.spyOn(recurringModel, 'update').mockResolvedValue(true)
    })

    test('a rule cannot be switched on through an edit: the status of PATCH is ignored', async () => {
        await call('patch', `/${ID}`, { status: 1, amount: 100 })
        expect(update.mock.calls[0][2]).not.toHaveProperty('status')
    })

    test('turning a late manual rule to automatic skips what was missed, like resuming', async () => {
        recurringModel.findById.mockResolvedValue({ ...saved, entryType: 'manual' })
        await call('patch', `/${ID}`, { entryType: 'auto' })
        expect(update.mock.calls[0][2].nextDueDate >= day(0)).toBe(true)
    })

    test('turning a late weekly rule to monthly and automatic counts the new schedule, not the old one', async () => {
        const start = day(-40)
        recurringModel.findById.mockResolvedValue({ ...saved, entryType: 'manual', frequency: 'WEEKLY', startDate: start, nextDueDate: start })
        await call('patch', `/${ID}`, { entryType: 'auto', frequency: 'MONTHLY' })
        expect(update.mock.calls[0][2].nextDueDate).toBe(ymd(nextOccurrence(start, 'MONTHLY', dayjs(day(-1)))))
    })

    test('Pay now books the entry today', async () => {
        lockedRow(row({ entryType: 'manual', frequency: 'MONTHLY', nextDueDate: `${day(0)} 00:00:00` }))
        await databaseService.payRecurring('user-a', ID, day(0))
        expect(ymd(databaseService.createTransaction.mock.calls[0][0].date)).toBe(day(0))
    })

    test('an edit runs under the user lock, on the same connection', async () => {
        await call('patch', `/${ID}`, { amount: 500 })
        expect(conn.query.mock.calls.some(([sql]) => /FROM users WHERE id = \? FOR UPDATE/.test(sql))).toBe(true)
        expect(update.mock.calls[0][3]).toBe(conn)
    })

    test('a create runs under the user lock too', async () => {
        const create = jest.spyOn(recurringModel, 'create').mockResolvedValue({})
        await call('post', '', { title: 'Rent', amount: 9000, type: 'EXPENSE', frequency: 'MONTHLY', startDate: day(0), accountId: ID })
        expect(conn.query.mock.calls.some(([sql]) => /FROM users WHERE id = \? FOR UPDATE/.test(sql))).toBe(true)
        expect(create.mock.calls[0][1]).toBe(conn)
    })

    test('the amount keeps 2 decimals', async () => {
        const create = jest.spyOn(recurringModel, 'create').mockResolvedValue({})
        await call('post', '', { title: 'Rent', amount: 10.555, type: 'EXPENSE', frequency: 'MONTHLY', startDate: day(0), accountId: ID })
        expect(create.mock.calls[0][0].amount).toBe(10.56)
    })

    test('pause with a target status is safe to send twice', async () => {
        recurringModel.findById.mockResolvedValue({ ...saved, status: 0 })
        const res = await call('patch', `/${ID}/toggle`, { status: 0 })
        expect(res.statusCode).toBe(200)
        expect(update).not.toHaveBeenCalled()
    })

    test('resume with a target status does nothing to a rule that is already running', async () => {
        const res = await call('patch', `/${ID}/toggle`, { status: 1 })
        expect(res.statusCode).toBe(200)
        expect(update).not.toHaveBeenCalled()
    })

    test('without a target status the toggle still flips, for older apps', async () => {
        await call('patch', `/${ID}/toggle`)
        expect(update.mock.calls[0][2].status).toBe(0)
    })

    test('a refusal reaches the client as a 4xx, not a 500', async () => {
        accountModel.findByPublicIdInternal.mockResolvedValue(null)
        const res = await call('post', '', { title: 'Rent', amount: 9000, type: 'EXPENSE', frequency: 'MONTHLY', startDate: day(0), accountId: ID })
        expect(res.statusCode).toBe(400)
    })
})

describe('Upcoming bills', () => {
    test('the chat list includes what is overdue, not only what is still ahead', async () => {
        const execute = jest.spyOn(pool, 'execute').mockResolvedValue([[]])
        await recurringModel.findUpcoming(1, 5)
        expect(execute.mock.calls[0][0]).not.toMatch(/CURDATE/)
    })

    test('Pay next counts the day of the person asking', async () => {
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        const upcoming = jest.spyOn(databaseService, 'getUpcomingTransactions').mockResolvedValue([])
        await request(app).get('/api/v1/reports/upcoming').set('Cookie', ['accessToken=t']).set('X-Tz-Offset', '330')
        expect(upcoming.mock.calls[0][1]).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })
})
