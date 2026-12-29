import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const call = (body) =>
    request(app).post(`/api/v1/accounts/${ID}/correct-balance`).set('Cookie', ['accessToken=t']).send(body)
const account = (over = {}) => ({ id: 1, publicId: ID, type: 'BANK', name: 'HDFC', balance: 1000, creditLimit: 0, isActive: 1, ...over })

afterAll(async () => {
    jest.restoreAllMocks()
    await pool.end()
})

describe('Correcting the balance of an account', () => {
    let correct

    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        jest.spyOn(databaseService, 'findAccountById').mockResolvedValue(account())
        correct = jest.spyOn(databaseService, 'correctBalance').mockResolvedValue()
    })

    test('sets a bank account to what it shows', async () => {
        expect((await call({ balance: 750 })).statusCode).toBe(200)
        expect(correct).toHaveBeenCalledWith(ID, user.id, 750)
    })

    test('takes what is owed on a card as money below zero', async () => {
        databaseService.findAccountById.mockResolvedValue(account({ type: 'CREDIT_CARD' }))
        await call({ balance: 750 })
        expect(correct).toHaveBeenCalledWith(ID, user.id, -750)
    })

    test.each([
        ['an investment, which has its own value', { type: 'INVESTMENT' }, { balance: 5 }, 400],
        ['a negative figure', {}, { balance: -5 }, 422],
        ['no figure', {}, {}, 422]
    ])('refuses %s', async (_, over, body, status) => {
        databaseService.findAccountById.mockResolvedValue(account(over))
        expect((await call(body)).statusCode).toBe(status)
        expect(correct).not.toHaveBeenCalled()
    })
})

describe('The correction entry', () => {
    const connection = { beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn(), query: jest.fn() }
    let move
    let save

    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        move = jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue({ balance: 750 })
        save = jest.spyOn(transactionModel, 'create').mockResolvedValue({ id: 9 })
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue(account())
        jest.spyOn(accountModel, 'findByIdInternal').mockResolvedValue(account())
    })

    test('records only the difference', async () => {
        await databaseService.correctBalance(ID, 1, 750)

        expect(move).toHaveBeenCalledWith(1, 1, -250, connection)
        expect(save.mock.calls[0][0]).toMatchObject({ type: 'expense', amount: 250, title: 'Balance Correction' })
    })

    test('adds nothing when the figure already matches', async () => {
        await databaseService.correctBalance(ID, 1, 1000)
        expect(save).not.toHaveBeenCalled()
    })

    test('is recorded even when a card turns out to be over its limit', async () => {
        const card = account({ type: 'CREDIT_CARD', balance: -900, creditLimit: 1000 })
        accountModel.findByPublicIdInternal.mockResolvedValue(card)
        accountModel.findByIdInternal.mockResolvedValue(card)

        await databaseService.correctBalance(ID, 1, -1200)

        expect(save).toHaveBeenCalled()
    })

    test('is not counted as income or spending in reports', async () => {
        const query = jest.fn().mockResolvedValue([[{}]])
        await transactionModel.getReportSummary(1, new Date(), new Date(), {}, { query })
        await transactionModel.getReportByCategory(1, new Date(), new Date(), 'expense', { query })
        await transactionModel.getReportTrend(1, new Date(), new Date(), 'day', 0, { query })

        for (const [sql] of query.mock.calls) expect(sql).toContain('\'balance correction\'')
    })
})
