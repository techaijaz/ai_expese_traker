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
    id: 9, publicId: ID, name: 'Gold bought in 2025', type: 'GOLD', quantity: '10.0000', unit: 'g', variety: '22K',
    currentValue: '71500.00', initialValue: '62000.00', acquiredAt: new Date('2025-03-12'), description: null, transactionId: null, ...over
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

const newLot = { name: 'Gold bought in 2025', type: 'GOLD', variety: '22K', quantity: 10, pricePerUnit: 6200, acquiredAt: '2025-03-12' }

describe('buying gold as a lot', () => {
    test('the server works out cost and worth now from grams, price and the day\'s rate', async () => {
        const res = await call('post', '/assets', newLot)

        expect(res.statusCode).toBe(201)
        expect(findRate).toHaveBeenCalledWith(user.id, 'GOLD', '22K', connection)
        expect(create).toHaveBeenCalledWith(
            expect.objectContaining({ quantity: 10, unit: 'g', variety: '22K', initialValue: 62000, currentValue: 71500 }),
            connection
        )
        // only table columns reach the insert
        expect(Object.keys(create.mock.calls[0][0])).not.toEqual(expect.arrayContaining(['pricePerUnit']))
    })

    test('a worth sent by the client is ignored for a lot priced by rate', async () => {
        await call('post', '/assets', { ...newLot, currentValue: 1 })
        expect(create).toHaveBeenCalledWith(expect.objectContaining({ currentValue: 71500 }), connection)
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

    test('land is valued by hand and carries no purity', async () => {
        await call('post', '/assets', { name: 'Plot, Nashik', type: 'LAND', variety: '22K', quantity: 2400, unit: 'sq ft', initialValue: 2880000, currentValue: 3240000 })

        expect(findRate).not.toHaveBeenCalled()
        expect(create).toHaveBeenCalledWith(expect.objectContaining({ type: 'LAND', variety: null, currentValue: 3240000, quantity: 2400, unit: 'sq ft' }), connection)
    })

    test('a purity of the other metal is refused, and so is a quantity of nothing', async () => {
        expect((await call('post', '/assets', { ...newLot, variety: '999' })).statusCode).toBe(400)
        expect((await call('post', '/assets', { ...newLot, quantity: 0 })).statusCode).toBe(422)
        expect(create).not.toHaveBeenCalled()
    })
})

describe("today's rate", () => {
    test('is saved for one purity and every lot of it is re-valued', async () => {
        const res = await call('put', '/assets/rates', { type: 'GOLD', variety: '22K', ratePerUnit: 7150.55 })

        expect(res.statusCode).toBe(200)
        expect(setRate).toHaveBeenCalledWith(user.id, 'GOLD', '22K', 7150.55, connection)
        expect(reprice).toHaveBeenCalledWith(user.id, 'GOLD', '22K', 7150.55, connection)
        expect(res.body.data.lots).toBe(3)
    })

    test('a purity that does not belong to the metal is refused and nothing is saved', async () => {
        const res = await call('put', '/assets/rates', { type: 'SILVER', variety: '22K', ratePerUnit: 98 })
        expect(res.statusCode).toBe(400)
        expect(setRate).not.toHaveBeenCalled()
    })

    test('the repricing is one UPDATE on this person, this metal and this purity, rounded to paise', async () => {
        jest.restoreAllMocks()
        const query = jest.fn().mockResolvedValue([{ affectedRows: 2 }])
        await assetModel.repriceByRate(5, 'GOLD', '22K', 7150.55, { query })
        const [sql, values] = query.mock.calls[0]
        expect(sql).toContain('ROUND(quantity * ?, 2)')
        expect(sql).toContain('userId = ? AND type = ? AND variety = ? AND isDeleted = 0')
        expect(values[0]).toBe(7150.55)
        expect(values.slice(2)).toEqual([5, 'GOLD', '22K'])
    })

    test('the arithmetic rounds to paise', () => {
        expect(lotWorth(8.5, 7150.55)).toBe(60779.68)
        expect(lotWorth(0.1, 0.2)).toBe(0.02)
        expect(lotCost({ quantity: 10, pricePerUnit: 6200 })).toBe(62000)
        expect(lotCost({ quantity: 10, pricePerUnit: 6200, initialValue: 61999.5 })).toBe(61999.5)
        expect(lotCost({ quantity: 3 })).toBe(0)
        expect(isRateLot({ type: 'GOLD', variety: null })).toBe(false)
        expect(isRateLot({ type: 'VEHICLE', variety: '22K' })).toBe(false)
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
        expect(update).toHaveBeenCalledWith(ID, user.id, expect.objectContaining({ quantity: 12, initialValue: 74400, currentValue: 85800 }), connection)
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
            name: 'Gold bought in 2025', type: 'GOLD', variety: '22K', quantity: 10, unit: 'g', initialValue: 62000,
            acquiredAt: '2025-03-12T00:00:00.000Z', description: 'Wedding set'
        })

        expect(res.statusCode).toBe(200)
        expect(moveTransaction).not.toHaveBeenCalled()
    })

    test('an old row valued by hand gets no unit when edited', async () => {
        assetModel.findByIdInternal.mockResolvedValue(lot({ variety: null, unit: null, quantity: '1.0000', currentValue: '51690.00', initialValue: '51690.00' }))

        await call('patch', `/assets/${ID}`, { description: 'x', variety: '', unit: '' })

        expect(update).toHaveBeenCalledWith(ID, user.id, expect.objectContaining({ variety: null, unit: null, currentValue: 51690 }), connection)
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

    test('changing the metal drops the old purity', async () => {
        await call('patch', `/assets/${ID}`, { type: 'VEHICLE', currentValue: 500000 })
        expect(update).toHaveBeenCalledWith(ID, user.id, expect.objectContaining({ type: 'VEHICLE', variety: null, currentValue: 500000 }), connection)
    })
})
