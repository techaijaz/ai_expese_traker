import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import budgetService from '../src/service/budgetService.js'
import categoryModel from '../src/model/categoryModel.js'
import transactionModel from '../src/model/transactionModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const OTHER = '550e8400-e29b-41d4-a716-446655440001'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const IST = 330

const row = (over = {}) => ({
    id: 1, publicId: ID, amount: '8000.00', period: 'Monthly', alertThreshold: 90, rollover: 1, notes: 'family',
    cat_publicId: 'food', cat_name: 'Food', cat_icon: 'Utensils', spent: '20000.00', ...over
})

afterAll(async () => {
    jest.restoreAllMocks()
    jest.useRealTimers()
    await pool.end()
})

describe('What a budget has spent', () => {
    let query

    beforeEach(() => {
        jest.restoreAllMocks()
        query = jest.spyOn(pool, 'query').mockResolvedValue([[row()]])
    })

    test('is added up from the entries themselves, so a new entry counts at once', async () => {
        const [budget] = await budgetService.getBudgetProgress(1, IST)

        const [sql] = query.mock.calls[0]
        expect(sql).toMatch(/SUM\(t\.amount\)/)
        expect(sql).not.toMatch(/budget_periods/)
        expect(budget.spentAmount).toBe(20000)
    })

    test('includes what was spent in its subcategories', async () => {
        await budgetService.getBudgetProgress(1, IST)
        expect(query.mock.calls[0][0]).toMatch(/parentId = b\.categoryId/)
    })

    test('leaves out budgets whose category was deleted', async () => {
        await budgetService.getBudgetProgress(1, IST)
        expect(query.mock.calls[0][0]).toMatch(/c\.isDeleted = 0/)
    })

    test('covers the month as the person counts it, not as the server does', async () => {
        jest.useFakeTimers({ now: new Date('2026-11-30T20:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] })
        await budgetService.getBudgetProgress(1, IST)
        jest.useRealTimers()

        // 1 December 01:30 in India is still 30 November in UTC
        const [from, to] = query.mock.calls[0][1]
        expect(from.toISOString()).toBe('2026-11-30T18:30:00.000Z')
        expect(to.toISOString()).toBe('2026-12-31T18:29:59.000Z')
    })

    test('says how far over it went, past 100%', async () => {
        const [budget] = await budgetService.getBudgetProgress(1, IST)
        expect(budget.percent).toBe(250)
        expect(budget.remaining).toBe(0)
    })

    test('can be read for an earlier month', async () => {
        await budgetService.getBudgetProgress(1, IST, '2026-11')
        const [from, to] = query.mock.calls[0][1]
        expect(from.toISOString()).toBe('2026-10-31T18:30:00.000Z')
        expect(to.toISOString()).toBe('2026-11-30T18:29:59.000Z')
    })

    test('is a monthly limit and nothing more', async () => {
        const [budget] = await budgetService.getBudgetProgress(1, IST)
        expect(budget).toMatchObject({ notes: 'family', categoryId: 'food' })
        expect(budget).not.toHaveProperty('period')
        expect(budget).not.toHaveProperty('alertThreshold')
        expect(budget).not.toHaveProperty('rollover')
    })
})

describe('See all in Transactions', () => {
    test('a category also shows the entries of its subcategories', async () => {
        jest.restoreAllMocks()
        const query = jest.spyOn(pool, 'query').mockResolvedValue([[{ count: 0 }]])
        await transactionModel.findAll(1, { categoryId: 'food' })
        await transactionModel.countAll(1, { categoryId: 'food' })
        await transactionModel.getReportSummary(1, new Date(), new Date(), { categoryId: 'food' })
        for (const [sql, params] of query.mock.calls) {
            expect(sql).toMatch(/c\.parentId = \(SELECT/)
            expect(params.filter((p) => p === 'food')).toHaveLength(2)
        }
    })
})

describe('Budget page and edits', () => {
    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
    })

    const call = (method, path, body, offset) => {
        const req = request(app)[method](`/api/v1/budget${path}`).set('Cookie', ['accessToken=t'])
        return (offset === undefined ? req : req.set('X-Tz-Offset', String(offset))).send(body)
    }

    test('reads the month in the time zone the app sends', async () => {
        const progress = jest.spyOn(budgetService, 'getBudgetProgress').mockResolvedValue([])
        await call('get', '/performance', undefined, IST)
        expect(progress).toHaveBeenCalledWith(user.id, IST, null)
    })

    test('reads the month asked for, and ignores one that is not a month', async () => {
        const progress = jest.spyOn(budgetService, 'getBudgetProgress').mockResolvedValue([])
        await call('get', '/performance?month=2026-11', undefined, IST)
        await call('get', '/performance?month=2026-13', undefined, IST)
        expect(progress.mock.calls.map((c) => c[2])).toEqual(['2026-11', null])
    })

    test('still saves a budget from an older app that sends period, alert and rollover', async () => {
        jest.spyOn(categoryModel, 'findByPublicIdInternal').mockResolvedValue({ id: 9 })
        jest.spyOn(databaseService, 'findBudget').mockResolvedValue(null)
        const create = jest.spyOn(databaseService, 'createBudget').mockResolvedValue({})

        const res = await call('post', '', { categoryId: OTHER, amount: 500, period: 'Weekly', alertThreshold: 50, rollover: 1 })

        expect(res.statusCode).toBe(201)
        expect(create).toHaveBeenCalledWith({ userId: user.id, categoryId: 9, amount: 500, notes: undefined })
    })

    test('refuses to move a budget to a category that already has one', async () => {
        jest.spyOn(databaseService, 'findBudget').mockImplementation(async (filter) =>
            filter.publicId ? { id: 1, publicId: ID } : { id: 2, publicId: OTHER }
        )
        jest.spyOn(categoryModel, 'findByPublicIdInternal').mockResolvedValue({ id: 9 })
        const update = jest.spyOn(databaseService, 'updateBudget').mockResolvedValue({})

        const res = await call('patch', `/${ID}`, { categoryId: OTHER })

        expect(res.statusCode).toBe(409)
        expect(update).not.toHaveBeenCalled()
    })
})
