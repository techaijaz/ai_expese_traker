import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import partyModel from '../src/model/partyModel.js'
import writeOffModel from '../src/model/writeOffModel.js'
import accountModel from '../src/model/accountModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const WO = '660e8400-e29b-41d4-a716-446655440001'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const call = (method, path, body) => request(app)[method](`/api/v1${path}`).set('Cookie', ['accessToken=t']).send(body)
const today = () => new Date().toISOString().slice(0, 10)

let adjust
let create
let moveMoney
let createEntry

beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
    const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
    adjust = jest.spyOn(partyModel, 'updateNetDebtInternal').mockResolvedValue()
    create = jest.spyOn(writeOffModel, 'create').mockResolvedValue(WO)
    moveMoney = jest.spyOn(accountModel, 'updateBalanceInternal')
    createEntry = jest.spyOn(databaseService, 'createTransaction')
})

afterAll(async () => {
    jest.restoreAllMocks()
    await pool.end()
})

const owes = (netDebt) => jest.spyOn(partyModel, 'findForUpdate').mockResolvedValue({ id: 5, publicId: ID, name: 'Juhi', netDebt })

describe('settling a person without money', () => {
    test('brings what they owe to zero and moves no account and adds no entry', async () => {
        owes('52711.84')

        const res = await call('post', `/parties/${ID}/write-off`, { expected: 52711.84, date: today(), reason: 'Not collected' })

        expect(res.statusCode).toBe(200)
        expect(create).toHaveBeenCalledWith(expect.objectContaining({ partyId: 5, amount: -52711.84, reason: 'Not collected' }), expect.anything())
        expect(adjust).toHaveBeenCalledWith(5, 'user-a', -52711.84, expect.anything())
        expect(moveMoney).not.toHaveBeenCalled()
        expect(createEntry).not.toHaveBeenCalled()
    })

    test('works the other way for what you owe them', async () => {
        owes('-416666.66')

        const res = await call('post', `/parties/${ID}/write-off`, { expected: -416666.66, date: today() })

        expect(res.statusCode).toBe(200)
        expect(adjust).toHaveBeenCalledWith(5, 'user-a', 416666.66, expect.anything())
    })

    test('refuses when nothing is owed either way', async () => {
        owes('0.00')

        const res = await call('post', `/parties/${ID}/write-off`, { expected: 0, date: today() })

        expect(res.statusCode).toBe(400)
        expect(adjust).not.toHaveBeenCalled()
    })

    test('refuses when the balance is no longer the one the person saw', async () => {
        owes('60000.00')

        const res = await call('post', `/parties/${ID}/write-off`, { expected: 52711.84, date: today() })

        expect(res.statusCode).toBe(409)
        expect(create).not.toHaveBeenCalled()
        expect(adjust).not.toHaveBeenCalled()
    })

    test('says not found for a person who is not theirs', async () => {
        jest.spyOn(partyModel, 'findForUpdate').mockResolvedValue(null)

        expect((await call('post', `/parties/${ID}/write-off`, { expected: 1, date: today() })).statusCode).toBe(404)
    })

    test('takes no date in the future and no reason over 200 characters', async () => {
        owes('10.00')

        expect((await call('post', `/parties/${ID}/write-off`, { expected: 10, date: '2999-01-01' })).statusCode).toBe(422)
        expect((await call('post', `/parties/${ID}/write-off`, { expected: 10, date: today(), reason: 'x'.repeat(201) })).statusCode).toBe(422)
        expect(adjust).not.toHaveBeenCalled()
    })
})

describe('undoing a settlement', () => {
    test('puts back what was cleared and removes the record, once', async () => {
        owes('0.00')
        const find = jest.spyOn(writeOffModel, 'findForUpdate').mockResolvedValueOnce({ id: 9, amount: '-52711.84' }).mockResolvedValueOnce(null)
        const remove = jest.spyOn(writeOffModel, 'delete').mockResolvedValue()

        expect((await call('delete', `/parties/${ID}/write-offs/${WO}`)).statusCode).toBe(200)
        expect(adjust).toHaveBeenCalledWith(5, 'user-a', 52711.84, expect.anything())
        expect(remove).toHaveBeenCalledWith(9, expect.anything())

        adjust.mockClear()
        expect((await call('delete', `/parties/${ID}/write-offs/${WO}`)).statusCode).toBe(404)
        expect(find).toHaveBeenCalledTimes(2)
        expect(adjust).not.toHaveBeenCalled()
    })
})
