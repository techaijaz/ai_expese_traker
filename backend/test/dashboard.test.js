import { jest, describe, test, expect, beforeEach, afterEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import budgetService from '../src/service/budgetService.js'
import budgetModel from '../src/model/budgetModel.js'
import budgetPeriodModel from '../src/model/budgetPeriodModel.js'
import upcomingModel from '../src/model/upcomingModel.js'
import quiker from '../src/util/quiker.js'
import recurringModel from '../src/model/recurringModel.js'
import { processRecurringTransactions } from '../src/job/recurringJob.js'
import pool from '../src/config/database.js'

const user = { id: 'user-1', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }

const db = (due, cards) => ({
    query: jest.fn().mockResolvedValueOnce([due]).mockResolvedValueOnce([cards])
})

describe('Dashboard data', () => {
    beforeEach(() => jest.restoreAllMocks())
    afterEach(() => jest.useRealTimers())
    afterAll(async () => {
        await pool.end()
    })

    test('lists recurring, EMI and card dues together, overdue first', async () => {
        const connection = db(
            [
                { title: 'Home loan EMI', amount: '12500.00', dueDate: '2026-12-15', kind: 'emi' },
                { title: 'Electricity', amount: '1450.00', dueDate: '2026-12-08', kind: 'recurring' }
            ],
            [{ name: 'SBI Card', balance: '-4836.00', dueDay: 13 }]
        )

        const list = await upcomingModel.findDue('user-1', '2026-12-11', connection)

        expect(list.map((d) => [d.title, d.amount, d.dueDate])).toEqual([
            ['Electricity', 1450, '2026-12-08'],
            ['SBI Card bill', 4836, '2026-12-13'],
            ['Home loan EMI', 12500, '2026-12-15']
        ])
    })

    test.each([
        ['2026-12-11', 5, '2027-01-05'],
        ['2027-02-10', 31, '2027-02-28']
    ])('on %s a card due day %i falls on %s', async (today, dueDay, expected) => {
        const [card] = await upcomingModel.findDue('user-1', today, db([], [{ name: 'SBI', balance: '-1.00', dueDay }]))

        expect(card.dueDate).toBe(expected)
    })

    test('budget amounts are numbers, so they can be added up', async () => {
        jest.spyOn(budgetModel, 'findAll').mockResolvedValue([{ id: 1, publicId: 'b1', amount: '12000.00' }])
        jest.spyOn(budgetPeriodModel, 'findOne').mockResolvedValue({ spentAmount: '5000.00' })

        const [budget] = await budgetService.getBudgetProgress('user-1')

        expect(budget.budgetAmount).toBe(12000)
    })

    test.each([
        ['an unfinished month with the same days of last month', '2026-12-11', '2026-12-01', '2026-12-31', '2026-11-01', '2026-11-11'],
        ['a finished month with the whole month before', '2026-12-11', '2026-05-01', '2026-05-31', '2026-04-01', '2026-04-30'],
        ['the 31st with a shorter month, to its end', '2026-12-31', '2026-12-01', '2026-12-31', '2026-11-01', '2026-11-30']
    ])('compares %s', async (_name, today, from, to, prevFrom, prevTo) => {
        jest.useFakeTimers({
            now: new Date(`${today}T10:00:00`),
            doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'queueMicrotask', 'performance', 'hrtime']
        })
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        jest.spyOn(databaseService, 'getSettingsByUserId').mockResolvedValue({})
        jest.spyOn(databaseService, 'getTotals').mockResolvedValue({ totalBalance: 0 })
        jest.spyOn(databaseService, 'getReportSummary')
            .mockResolvedValueOnce({ income: 10, expense: 5, savings: 5 })
            .mockResolvedValueOnce({ income: 8, expense: 4, savings: 4 })

        const res = await request(app).get(`/api/v1/reports/overview?startDate=${from}&endDate=${to}`).set('Cookie', ['accessToken=t'])

        expect(res.body.data.period.previous).toEqual({ start: `${prevFrom} 00:00:00`, end: `${prevTo} 23:59:59` })
        expect(res.body.data.previousMonth).toEqual({ income: 8, expense: 4, savings: 4 })
    })

    const task = { id: 7, userId: 'user-1', title: 'Electricity', amount: '1450.00', type: 'EXPENSE', status: 1, frequency: 'MONTHLY', nextDueDate: '2026-12-08 00:00:00', accountId: 3, categoryId: 5 }

    const taskConnection = () => {
        const connection = { query: jest.fn().mockResolvedValue([[task]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({ updatedAccounts: [] })
        jest.spyOn(recurringModel, 'updateInternal').mockResolvedValue(true)
        return connection
    }

    test('mark paid books the bill from its account and moves it to the next date', async () => {
        const connection = taskConnection()

        await databaseService.payRecurring('user-1', 'rec-1', '2026-12-08')

        expect(databaseService.createTransaction).toHaveBeenCalledWith(
            expect.objectContaining({ userId: 'user-1', type: 'expense', amount: '1450.00', accountId: 3, categoryId: 5, recurringId: 7 }),
            connection
        )
        const [, , change] = recurringModel.updateInternal.mock.calls[0]
        expect(change.nextDueDate).toEqual(new Date('2027-01-08T00:00:00'))
    })

    test('a second mark paid for the same date books nothing', async () => {
        taskConnection()

        await expect(databaseService.payRecurring('user-1', 'rec-1', '2026-11-08')).rejects.toThrow('already recorded')

        expect(databaseService.createTransaction).not.toHaveBeenCalled()
    })

    test('a bill the user pays by hand stays due until it is marked paid', async () => {
        jest.spyOn(databaseService, 'findDueRecurring').mockResolvedValue([{ ...task, entryType: 'manual' }])
        jest.spyOn(databaseService, 'updateRecurringInternal').mockResolvedValue(true)

        await processRecurringTransactions()

        expect(databaseService.updateRecurringInternal).not.toHaveBeenCalled()
    })
})
