import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import assetModel from '../src/model/assetModel.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'
import { lotWorth, lotCost, isRateLot } from '../src/util/assetMath.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const call = (method, path, body) => request(app)[method](`/api/v1${path}`).set('Cookie', ['accessToken=t']).send(body)

let connection
let create
let update
let setRate
let reprice
let findRate
let moveTransaction
let makeTransaction

// a lot as the table holds it
const lot = (over = {}) => ({
    id: 9, publicId: ID, name: 'Gold bought in 2025', type: 'GOLD', quantity: '10.0000', unit: 'g', variety: null, salePercent: '80.00',
    currentValue: '57200.00', initialValue: '62000.00', acquiredAt: new Date('2025-03-12'), description: null, transactionId: null, ...over
})

beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
    connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
    create = jest.spyOn(assetModel, 'create').mockImplementation(async (data) => ({ publicId: ID, ...data }))
    update = jest.spyOn(assetModel, 'update').mockResolvedValue({})
    setRate = jest.spyOn(assetModel, 'saveRate').mockResolvedValue()
    reprice = jest.spyOn(assetModel, 'repriceByRate').mockResolvedValue(3)
    findRate = jest.spyOn(assetModel, 'findRate').mockResolvedValue(7150)
    jest.spyOn(assetModel, 'findByPublicIdInternal').mockResolvedValue({ id: 9 })
    jest.spyOn(assetModel, 'findById').mockResolvedValue(lot())
    jest.spyOn(assetModel, 'findByIdInternal').mockResolvedValue(lot())
    moveTransaction = jest.spyOn(databaseService, 'updateTransaction').mockResolvedValue({})
    makeTransaction = jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({ transaction: { id: 77 } })
})

afterAll(async () => {
    jest.restoreAllMocks()
    await pool.end()
})

const newLot = { name: 'Gold bought in 2025', type: 'GOLD', salePercent: 80, quantity: 10, pricePerUnit: 6200, acquiredAt: '2025-03-12' }

describe('buying gold as a lot', () => {
    test('the server works out cost and what a sarafa would pay from grams, price, the pure rate and the sale percent', async () => {
        const res = await call('post', '/assets', newLot)

        expect(res.statusCode).toBe(201)
        expect(findRate).toHaveBeenCalledWith(user.id, 'GOLD', '24K', connection)
        expect(create).toHaveBeenCalledWith(
            expect.objectContaining({ quantity: 10, unit: 'g', salePercent: 80, initialValue: 62000, currentValue: 57200 }),
            connection
        )
        // only table columns reach the insert
        expect(Object.keys(create.mock.calls[0][0])).not.toEqual(expect.arrayContaining(['pricePerUnit']))
    })

    test('a worth sent by the client is ignored for a lot priced by rate', async () => {
        await call('post', '/assets', { ...newLot, currentValue: 1 })
        expect(create).toHaveBeenCalledWith(expect.objectContaining({ currentValue: 57200 }), connection)
    })

    test('with no rate set yet it is worth what it cost', async () => {
        findRate.mockResolvedValue(null)
        await call('post', '/assets', newLot)
        expect(create).toHaveBeenCalledWith(expect.objectContaining({ initialValue: 62000, currentValue: 62000 }), connection)
    })

    test('paid from an account, one expense of the cost is made on the same connection', async () => {
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue({ id: 4 })

        await call('post', '/assets', { ...newLot, associatedAccountId: ID })

        expect(makeTransaction).toHaveBeenCalledWith(expect.objectContaining({ accountId: 4, type: 'expense', amount: 62000, title: 'Asset Purchase: Gold bought in 2025' }), connection)
        expect(create).toHaveBeenCalledWith(expect.objectContaining({ transactionId: 77 }), connection)
        expect(create.mock.calls[0][0]).not.toHaveProperty('associatedAccountId')
    })

    test('land is valued by hand and carries no sale percent', async () => {
        await call('post', '/assets', { name: 'Plot, Nashik', type: 'LAND', salePercent: 80, quantity: 2400, unit: 'sq ft', initialValue: 2880000, currentValue: 3240000 })

        expect(findRate).not.toHaveBeenCalled()
        expect(create).toHaveBeenCalledWith(expect.objectContaining({ type: 'LAND', salePercent: null, currentValue: 3240000, quantity: 2400, unit: 'sq ft' }), connection)
    })

    test('a sale percent over 100 is refused, and so is a quantity of nothing', async () => {
        expect((await call('post', '/assets', { ...newLot, salePercent: 101 })).statusCode).toBe(422)
        expect((await call('post', '/assets', { ...newLot, quantity: 0 })).statusCode).toBe(422)
        expect(create).not.toHaveBeenCalled()
    })
})

describe('today\'s rate', () => {
    test('is saved for the pure metal and every lot of that metal is re-valued', async () => {
        const res = await call('put', '/assets/rates', { type: 'GOLD', ratePerUnit: 7150.55 })

        expect(res.statusCode).toBe(200)
        expect(setRate).toHaveBeenCalledWith(user.id, 'GOLD', '24K', 7150.55, connection)
        expect(reprice).toHaveBeenCalledWith(user.id, 'GOLD', 7150.55, connection)
        expect(res.body.data.lots).toBe(3)
    })

    test('silver is saved against its 999 row', async () => {
        await call('put', '/assets/rates', { type: 'SILVER', ratePerUnit: 98 })
        expect(setRate).toHaveBeenCalledWith(user.id, 'SILVER', '999', 98, connection)
    })

    test('a purity in the body is refused', async () => {
        expect((await call('put', '/assets/rates', { type: 'SILVER', variety: '22K', ratePerUnit: 98 })).statusCode).toBe(422)
        expect(setRate).not.toHaveBeenCalled()
    })

    test('the repricing is one UPDATE on this person and this metal, only lots with a sale percent, rounded to paise', async () => {
        jest.restoreAllMocks()
        const query = jest.fn().mockResolvedValue([{ affectedRows: 2 }])
        await assetModel.repriceByRate(5, 'GOLD', 7150.55, { query })
        const [sql, values] = query.mock.calls[0]
        expect(sql).toContain('ROUND(quantity * ? * salePercent / 100, 2)')
        expect(sql).toContain('userId = ? AND type = ? AND salePercent IS NOT NULL AND isDeleted = 0')
        expect(values[0]).toBe(7150.55)
        expect(values.slice(2)).toEqual([5, 'GOLD'])
    })

    test('the arithmetic rounds to paise', () => {
        // 10 g bought for 1,30,000 and a sarafa that pays 80% of a 13,000 pure rate
        expect(lotWorth(10, 13000, 80)).toBe(104000)
        expect(lotWorth(8.5, 7150.55, 75)).toBe(45584.76)
        expect(lotWorth(0.1, 0.2, 100)).toBe(0.02)
        expect(lotCost({ quantity: 10, pricePerUnit: 6200 })).toBe(62000)
        expect(lotCost({ quantity: 10, pricePerUnit: 6200, initialValue: 61999.5 })).toBe(61999.5)
        expect(lotCost({ quantity: 3 })).toBe(0)
        expect(isRateLot({ type: 'GOLD', salePercent: null })).toBe(false)
        expect(isRateLot({ type: 'GOLD', salePercent: '80.00' })).toBe(true)
        expect(isRateLot({ type: 'VEHICLE', salePercent: '80.00' })).toBe(false)
    })
})

describe('editing a lot', () => {
    const paid = () => {
        assetModel.findByIdInternal.mockResolvedValue(lot({ transactionId: 77 }))
        jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue({ id: 77, accountId: 4, amount: '62000.00' })
    }

    test('a new quantity re-values it from the rate and the client worth is ignored', async () => {
        const res = await call('patch', `/assets/${ID}`, { quantity: 12, initialValue: 74400, currentValue: 5 })

        expect(res.statusCode).toBe(200)
        expect(update).toHaveBeenCalledWith(ID, user.id, expect.objectContaining({ quantity: 12, initialValue: 74400, currentValue: 68640 }), connection)
    })

    test('the expense that paid for it follows the new cost, on the same connection', async () => {
        paid()
        jest.spyOn(accountModel, 'findByIdInternal').mockResolvedValue({ id: 4, isDeleted: 0 })

        await call('patch', `/assets/${ID}`, { quantity: 12, initialValue: 74400 })

        expect(moveTransaction).toHaveBeenCalledWith(77, user.id, expect.objectContaining({ amount: 74400, title: 'Asset Purchase: Gold bought in 2025' }), connection)
        expect(update).toHaveBeenCalled()
    })

    test('the whole payload the popup sends with nothing changed leaves the expense and balance alone', async () => {
        paid()
        jest.spyOn(accountModel, 'findByIdInternal').mockResolvedValue({ id: 4, isDeleted: 0 })

        const res = await call('patch', `/assets/${ID}`, {
            name: 'Gold bought in 2025', type: 'GOLD', salePercent: 80, quantity: 10, unit: 'g', initialValue: 62000,
            acquiredAt: '2025-03-12T00:00:00.000Z', description: 'Wedding set'
        })

        expect(res.statusCode).toBe(200)
        expect(moveTransaction).not.toHaveBeenCalled()
    })

    describe('an old row valued by hand', () => {
        beforeEach(() => {
            assetModel.findByIdInternal.mockResolvedValue(lot({ salePercent: null, unit: null, quantity: '1.0000', currentValue: '51690.00', initialValue: '51690.00' }))
        })

        test('gets no unit when edited', async () => {
            await call('patch', `/assets/${ID}`, { description: 'x', salePercent: null, unit: '' })
            expect(update).toHaveBeenCalledWith(ID, user.id, expect.objectContaining({ salePercent: null, unit: null, currentValue: 51690 }), connection)
        })

        test('is not given a sale percent without its weight, or it would be valued as 1 gram', async () => {
            expect((await call('patch', `/assets/${ID}`, { salePercent: 80 })).statusCode).toBe(400)
            expect((await call('patch', `/assets/${ID}`, { salePercent: 80, quantity: 1 })).statusCode).toBe(400)
            expect(update).not.toHaveBeenCalled()
        })

        test('a row whose weight was saved with no unit may be given a percent without sending the weight again', async () => {
            assetModel.findByIdInternal.mockResolvedValue(lot({ salePercent: null, unit: null, quantity: '20.0000', currentValue: '3097.00', initialValue: '4392.00' }))
            const res = await call('patch', `/assets/${ID}`, { salePercent: 80 })
            expect(res.statusCode).toBe(200)
        })

        test('with its weight and a sale percent is valued from the rate', async () => {
            await call('patch', `/assets/${ID}`, { salePercent: 80, quantity: 4, initialValue: 51690 })
            expect(update).toHaveBeenCalledWith(ID, user.id, expect.objectContaining({ quantity: 4, unit: 'g', salePercent: 80, currentValue: 22880 }), connection)
        })
    })

    test('a note alone does not touch the expense', async () => {
        paid()
        await call('patch', `/assets/${ID}`, { description: 'Wedding set' })
        expect(moveTransaction).not.toHaveBeenCalled()
    })

    test('from a deleted account the entry stays as it was and only the lot changes', async () => {
        paid()
        jest.spyOn(accountModel, 'findByIdInternal').mockResolvedValue({ id: 4, isDeleted: 1 })

        const res = await call('patch', `/assets/${ID}`, { initialValue: 70000 })

        expect(res.statusCode).toBe(200)
        expect(moveTransaction).not.toHaveBeenCalled()
        expect(update).toHaveBeenCalledWith(ID, user.id, expect.objectContaining({ initialValue: 70000 }), connection)
    })

    test('a refusal from the entry is shown as it is and the lot is not changed', async () => {
        paid()
        jest.spyOn(accountModel, 'findByIdInternal').mockResolvedValue({ id: 4, isDeleted: 0 })
        moveTransaction.mockRejectedValue(Object.assign(new Error('HDFC is inactive. Turn it back on to change this amount.'), { clientStatus: 400 }))

        const res = await call('patch', `/assets/${ID}`, { initialValue: 70000 })

        expect(res.statusCode).toBe(400)
        expect(res.body.message).toContain('inactive')
        expect(update).not.toHaveBeenCalled()
    })

    test('the paying account cannot be sent on an edit, so no such column reaches the SQL', async () => {
        const res = await call('patch', `/assets/${ID}`, { associatedAccountId: ID })
        expect(res.statusCode).toBe(422)
        expect(update).not.toHaveBeenCalled()
    })

    test('changing the metal drops the old sale percent', async () => {
        await call('patch', `/assets/${ID}`, { type: 'VEHICLE', currentValue: 500000 })
        expect(update).toHaveBeenCalledWith(ID, user.id, expect.objectContaining({ type: 'VEHICLE', salePercent: null, currentValue: 500000 }), connection)
    })
})
