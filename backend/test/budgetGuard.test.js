import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import budgetService from '../src/service/budgetService.js'
import budgetModel from '../src/model/budgetModel.js'
import categoryModel from '../src/model/categoryModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const CAT = '550e8400-e29b-41d4-a716-446655440001'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const conn = { query: jest.fn() }

afterAll(async () => {
    jest.restoreAllMocks()
    await pool.end()
})

const call = (method, path, body) => request(app)[method](`/api/v1/budget${path}`).set('Cookie', ['accessToken=t']).send(body)

let overlap
let create
let update

beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
    jest.spyOn(databaseService, 'inUserTransaction').mockImplementation(async (userId, cb) => cb(conn))
    jest.spyOn(categoryModel, 'findByPublicIdInternal').mockResolvedValue({ id: 9, name: 'Food', type: 'EXPENSE', parentId: null })
    overlap = jest.spyOn(budgetModel, 'findOverlapping').mockResolvedValue([])
    create = jest.spyOn(budgetModel, 'create').mockResolvedValue({ publicId: ID, amount: 500 })
    update = jest.spyOn(budgetModel, 'update').mockResolvedValue({ publicId: ID })
})

describe('A new budget must not overlap another one', () => {
    test('is made inside the user lock, with the same connection for the checks and the write', async () => {
        const res = await call('post', '', { categoryId: CAT, amount: 500 })
        expect(res.statusCode).toBe(201)
        expect(databaseService.inUserTransaction).toHaveBeenCalledWith(user.id, expect.any(Function))
        expect(overlap).toHaveBeenCalledWith(user.id, expect.objectContaining({ id: 9 }), null, conn)
        expect(create).toHaveBeenCalledWith({ userId: user.id, categoryId: 9, amount: 500, notes: undefined }, conn)
    })

    test('refuses an income category', async () => {
        categoryModel.findByPublicIdInternal.mockResolvedValue({ id: 9, name: 'Salary', type: 'INCOME', parentId: null })
        const res = await call('post', '', { categoryId: CAT, amount: 500 })
        expect(res.statusCode).toBe(422)
        expect(res.body.message).toMatch(/expense/i)
        expect(create).not.toHaveBeenCalled()
    })

    test('refuses a category that already has a budget', async () => {
        overlap.mockResolvedValue([{ categoryId: 9, name: 'Food' }])
        const res = await call('post', '', { categoryId: CAT, amount: 500 })
        expect(res.statusCode).toBe(409)
        expect(res.body.message).toMatch(/already has a budget/)
        expect(create).not.toHaveBeenCalled()
    })

    test('refuses a subcategory whose parent has a budget, and names the parent', async () => {
        categoryModel.findByPublicIdInternal.mockResolvedValue({ id: 9, name: 'Pizza', type: 'EXPENSE', parentId: 4 })
        overlap.mockResolvedValue([{ categoryId: 4, name: 'Food' }])
        const res = await call('post', '', { categoryId: CAT, amount: 500 })
        expect(res.statusCode).toBe(409)
        expect(res.body.message).toMatch(/Food/)
        expect(res.body.message).toMatch(/already counts/)
        expect(create).not.toHaveBeenCalled()
    })

    test('refuses a parent when one of its subcategories has a budget, and names it', async () => {
        overlap.mockResolvedValue([{ categoryId: 12, name: 'Pizza' }])
        const res = await call('post', '', { categoryId: CAT, amount: 500 })
        expect(res.statusCode).toBe(409)
        expect(res.body.message).toMatch(/Pizza/)
        expect(create).not.toHaveBeenCalled()
    })

    test('keeps at most 2 decimals of the amount', async () => {
        await call('post', '', { categoryId: CAT, amount: 10.555 })
        expect(create.mock.calls[0][0].amount).toBe(10.56)
    })

    test('does not hand out the internal numeric id', async () => {
        create.mockResolvedValue({ id: 77, publicId: ID, amount: 500 })
        const res = await call('post', '', { categoryId: CAT, amount: 500 })
        expect(res.body.data).not.toHaveProperty('id')
        expect(res.body.data.publicId).toBe(ID)
    })
})

describe('Editing a budget', () => {
    beforeEach(() => {
        jest.spyOn(budgetModel, 'findOne').mockResolvedValue({ id: 1, publicId: ID, categoryId: 5 })
    })

    test('checks nothing when the category stays the same, so an old overlap can still be edited', async () => {
        categoryModel.findByPublicIdInternal.mockResolvedValue({ id: 5, name: 'Food', type: 'EXPENSE', parentId: null })
        overlap.mockResolvedValue([{ categoryId: 12, name: 'Pizza' }])
        const res = await call('patch', `/${ID}`, { categoryId: CAT, amount: 900 })
        expect(res.statusCode).toBe(200)
        expect(overlap).not.toHaveBeenCalled()
        expect(update.mock.calls[0][3]).toBe(conn)
    })

    test('checks a move to another category, leaving the budget itself out', async () => {
        overlap.mockResolvedValue([{ categoryId: 4, name: 'Food' }])
        const res = await call('patch', `/${ID}`, { categoryId: CAT })
        expect(overlap).toHaveBeenCalledWith(user.id, expect.objectContaining({ id: 9 }), ID, conn)
        expect(res.statusCode).toBe(409)
        expect(update).not.toHaveBeenCalled()
    })

    test('refuses a move to an income category', async () => {
        categoryModel.findByPublicIdInternal.mockResolvedValue({ id: 9, name: 'Salary', type: 'INCOME', parentId: null })
        const res = await call('patch', `/${ID}`, { categoryId: CAT })
        expect(res.statusCode).toBe(422)
        expect(update).not.toHaveBeenCalled()
    })
})

describe('Categories and their budgets', () => {
    const put = (body) => request(app).patch(`/api/v1/categories/${CAT}`).set('Cookie', ['accessToken=t']).send(body)
    const del = () => request(app).delete(`/api/v1/categories/${CAT}`).set('Cookie', ['accessToken=t'])

    test('deleting a category turns off its budget and its subcategories budgets, together with the category', async () => {
        const off = jest.spyOn(budgetModel, 'deactivateForCategory').mockResolvedValue(true)
        jest.spyOn(categoryModel, 'delete').mockResolvedValue(true)
        jest.spyOn(categoryModel, 'deleteSubCategories').mockResolvedValue()
        const res = await del()
        expect(res.statusCode).toBe(200)
        expect(off).toHaveBeenCalledWith(9, user.id, conn)
    })

    test('moving a category under one that has a budget is refused when it has its own budget', async () => {
        jest.spyOn(categoryModel, 'findByPublicIdInternal').mockImplementation(async (id) =>
            id === CAT ? { id: 9, name: 'Pizza', type: 'EXPENSE', parentId: null } : { id: 4, name: 'Food', type: 'EXPENSE', parentId: null }
        )
        jest.spyOn(budgetModel, 'findForCategory').mockResolvedValue([{ categoryId: 9 }, { categoryId: 4 }])
        const save = jest.spyOn(categoryModel, 'update').mockResolvedValue({ publicId: CAT })
        const res = await put({ parentId: '550e8400-e29b-41d4-a716-446655440009' })
        expect(res.statusCode).toBe(409)
        expect(save).not.toHaveBeenCalled()
    })

    test('turning an expense category with a budget into income is refused', async () => {
        jest.spyOn(budgetModel, 'findForCategory').mockResolvedValue([{ categoryId: 9 }])
        const save = jest.spyOn(categoryModel, 'update').mockResolvedValue({ publicId: CAT })
        const res = await put({ type: 'INCOME' })
        expect(res.statusCode).toBe(409)
        expect(save).not.toHaveBeenCalled()
    })
})

describe('Spent against a budget', () => {
    const progress = async (amount, spent) => {
        jest.spyOn(budgetModel, 'findAllWithSpent').mockResolvedValue([{ publicId: ID, amount, spent, cat_publicId: 'f', cat_name: 'Food' }])
        return (await budgetService.getBudgetProgress(1, 330))[0]
    }

    test('is over only when spent is more than the budget', async () => {
        expect((await progress('1000', '1000')).over).toBe(false)
        expect((await progress('1000', '1000.01')).over).toBe(true)
        expect((await progress('1000', '996')).over).toBe(false)
    })

    test('never shows 100 percent for a budget that is not used up, or less than 101 once over', async () => {
        expect((await progress('1000', '996')).percent).toBe(99)
        expect((await progress('1000', '1000')).percent).toBe(100)
        expect((await progress('1000', '1002')).percent).toBe(101)
        expect((await progress('1000', '2500')).percent).toBe(250)
    })
})

describe('A budget list, SQL', () => {
    test('findOverlapping only looks at live budgets on live categories, in this user, on the category, its parent or its children', async () => {
        overlap.mockRestore()
        const q = jest.spyOn(pool, 'query').mockResolvedValue([[]])
        await budgetModel.findOverlapping(1, { id: 9, parentId: 4 }, ID)
        const [sql, params] = q.mock.calls[0]
        expect(sql).toMatch(/isActive = 1/)
        expect(sql).toMatch(/c\.isDeleted = 0/)
        expect(sql).toMatch(/c\.parentId = \?/)
        expect(params).toEqual(expect.arrayContaining([1, 9, 4, ID]))
    })
})

describe('What the chat says about budgets', () => {
    test('calls a budget over only when it is over, not when 99.6% rounds up', async () => {
        const { buildBudgetResult } = await import('../src/controller/chatController.js')
        const list = [
            { categoryName: 'Food', budgetAmount: 1000, spentAmount: 1002, over: true, percent: 101 },
            { categoryName: 'Fuel', budgetAmount: 1000, spentAmount: 1000, over: false, percent: 100 }
        ]
        const result = buildBudgetResult(list)
        expect(result.summary.overBudgetCategories).toEqual(['Food'])
        expect(buildBudgetResult(list, { overBudgetOnly: true }).budgets).toHaveLength(1)
    })
})

describe('Deleting a category', () => {
    test('removes the subcategories while their parent can still be found, then the parent', async () => {
        const order = []
        jest.spyOn(budgetModel, 'deactivateForCategory').mockImplementation(async () => order.push('budgets'))
        jest.spyOn(categoryModel, 'deleteSubCategories').mockImplementation(async () => order.push('subs'))
        jest.spyOn(categoryModel, 'delete').mockImplementation(async () => order.push('parent'))
        await request(app).delete(`/api/v1/categories/${CAT}`).set('Cookie', ['accessToken=t'])
        expect(order).toEqual(['budgets', 'subs', 'parent'])
    })
})

describe('Chat and the time zone', () => {
    test('reads the budget month in the time zone the app sends', async () => {
        const { executeToolCall } = await import('../src/controller/chatController.js')
        const progress = jest.spyOn(budgetService, 'getBudgetProgress').mockResolvedValue([])
        await executeToolCall({ name: 'get_budgets', args: {} }, 1, 'p', 330)
        expect(progress).toHaveBeenCalledWith(1, 330)
    })
})
