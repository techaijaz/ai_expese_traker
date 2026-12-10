import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import httpError from '../src/util/httpError.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const OTHER = '550e8400-e29b-41d4-a716-446655440001'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }

const call = (method, path, body) =>
    request(app)[method](`/api/v1${path}`).set('Cookie', ['accessToken=t']).send(body)

const account = (over = {}) => ({ publicId: ID, type: 'BANK', name: 'HDFC', balance: 1000, isActive: 1, isDefault: 0, ...over })

describe('Account rules', () => {
    let create
    let update
    let pause

    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        jest.spyOn(databaseService, 'countAccountsByType').mockResolvedValue(0)
        jest.spyOn(databaseService, 'countOtherAccounts').mockResolvedValue(0)
        jest.spyOn(databaseService, 'unsetDefaultAccounts').mockResolvedValue()
        jest.spyOn(databaseService, 'findAccountById').mockResolvedValue(account())
        jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({})
        create = jest.spyOn(databaseService, 'createAccountWithTransaction').mockResolvedValue(account())
        update = jest.spyOn(databaseService, 'updateAccount').mockResolvedValue(account())
        pause = jest.spyOn(databaseService, 'pauseRecurringByAccount').mockResolvedValue(2)
        jest.spyOn(databaseService, 'deleteAccount').mockResolvedValue(true)
    })

    afterAll(async () => {
        jest.restoreAllMocks()
        await pool.end()
    })

    test.each([
        ['a Cash account, even when none exists', { name: 'My cash', type: 'CASH' }, 403],
        ['a bank without digits', { name: 'HDFC', type: 'BANK' }, 422],
        ['a bank with letters as digits', { name: 'HDFC', type: 'BANK', accountNumber: 'abcd' }, 422],
        ['a card without digits', { name: 'SBI', type: 'CREDIT_CARD', accountNumber: '' }, 422],
        ['a negative credit limit', { name: 'SBI', type: 'CREDIT_CARD', accountNumber: '1234', creditLimit: -1 }, 422],
        ['a balance too big for the database', { name: 'HDFC', type: 'BANK', accountNumber: '1234', balance: 1e13 }, 422],
        ['a type the database does not have', { name: 'Shop', type: 'BUSINESS' }, 422],
        ['a default non-RuPay card', { name: 'SBI', type: 'CREDIT_CARD', accountNumber: '1234', creditCardType: 'VISA', isDefault: 1 }, 422]
    ])('refuses to create %s', async (_, body, status) => {
        const res = await call('post', '/accounts', body)
        expect(res.statusCode).toBe(status)
        expect(create).not.toHaveBeenCalled()
    })

    test.each([
        ['a two letter bank name with digits', { name: 'SC', type: 'BANK', accountNumber: '1234' }],
        ['a wallet without digits', { name: 'Paytm', type: 'WALLET', accountNumber: '' }]
    ])('creates %s', async (_, body) => {
        expect((await call('post', '/accounts', body)).statusCode).toBe(201)
    })

    test('refuses to blank the digits of a bank account', async () => {
        const res = await call('patch', `/accounts/${ID}`, { accountNumber: '' })
        expect(res.statusCode).toBe(422)
        expect(update).not.toHaveBeenCalled()
    })

    test('refuses letters as the digits of a bank account', async () => {
        expect((await call('patch', `/accounts/${ID}`, { accountNumber: '12ab' })).statusCode).toBe(422)
    })

    test('refuses to make a non-RuPay card the default', async () => {
        databaseService.findAccountById.mockResolvedValue(account({ type: 'CREDIT_CARD', creditCardType: 'VISA' }))
        expect((await call('patch', `/accounts/${ID}`, { isDefault: 1 })).statusCode).toBe(400)
        expect(update).not.toHaveBeenCalled()
    })

    test('deactivating an account pauses its recurring payments', async () => {
        expect((await call('patch', `/accounts/${ID}`, { isActive: 0 })).statusCode).toBe(200)
        expect(pause).toHaveBeenCalledWith(ID, user.id)
    })

    test('deleting an account pauses its recurring payments and says how many', async () => {
        const res = await call('delete', `/accounts/${ID}`)
        expect(res.statusCode).toBe(200)
        expect(pause).toHaveBeenCalledWith(ID, user.id)
        expect(res.body.data.pausedRecurring).toBe(2)
    })

    test.each([
        ['a negative amount', { accountId: ID, targetAccountId: OTHER, amount: -500 }],
        ['text as the amount', { accountId: ID, targetAccountId: OTHER, amount: 'abc' }],
        ['the same account twice', { accountId: ID, targetAccountId: ID, amount: 500 }]
    ])('refuses a transfer with %s', async (_, body) => {
        const res = await call('post', '/accounts/transfer-funds', body)
        expect(res.statusCode).toBe(422)
        expect(databaseService.createTransaction).not.toHaveBeenCalled()
    })

    test.each([['abc'], [-1], [0]])('refuses to add %s as money', async (amount) => {
        const res = await call('put', `/accounts/add-amount/${ID}`, { amount })
        expect(res.statusCode).toBe(422)
        expect(databaseService.createTransaction).not.toHaveBeenCalled()
    })

    test('does not resume a recurring payment on an inactive account', async () => {
        jest.spyOn(databaseService, 'findRecurringById').mockResolvedValue({ status: 0, account: { publicId: ID, name: 'HDFC' } })
        const resume = jest.spyOn(databaseService, 'updateRecurring').mockResolvedValue({})
        databaseService.findAccountById.mockResolvedValue(account({ isActive: 0 }))

        const res = await call('patch', `/recurring-transactions/${ID}/toggle`)

        expect(res.statusCode).toBe(400)
        expect(res.body.message).toBe('HDFC is inactive or deleted')
        expect(resume).not.toHaveBeenCalled()
    })
})

describe('Entries and inactive or deleted accounts', () => {
    const connection = { beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn(), query: jest.fn() }
    const old = { id: 7, publicId: OTHER, type: 'expense', amount: 100, accountId: 1, targetAccountId: null }
    const row = (over) => ({ id: 1, publicId: ID, name: 'HDFC', type: 'BANK', balance: 1000, isActive: 1, ...over })

    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue({ balance: 900 })
        jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old)
        jest.spyOn(transactionModel, 'findByPublicIdInternal').mockResolvedValue(old)
        jest.spyOn(transactionModel, 'update').mockResolvedValue(true)
        jest.spyOn(transactionModel, 'findById').mockResolvedValue(old)
    })

    test('an inactive account takes no new entry', async () => {
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue(row({ isActive: 0 }))
        await expect(databaseService.createTransaction({ userId: 1, accountId: ID, type: 'expense', amount: 10 })).rejects.toMatchObject({
            message: 'HDFC is inactive',
            clientStatus: 400
        })
        expect(accountModel.updateBalanceInternal).not.toHaveBeenCalled()
    })

    test('an old entry of a deleted account can still be edited', async () => {
        // A deleted account is only returned when deleted rows are asked for.
        jest.spyOn(accountModel, 'findByIdInternal').mockImplementation(async (id, userId, conn, includeDeleted) => (includeDeleted ? row() : null))
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue(null)

        await databaseService.updateTransaction(OTHER, 1, { accountId: ID, amount: 150 })

        expect(transactionModel.update).toHaveBeenCalled()
    })

    test('an old entry cannot be moved to an inactive account', async () => {
        jest.spyOn(accountModel, 'findByIdInternal').mockResolvedValue(row())
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue(row({ id: 2, publicId: OTHER, name: 'SBI', isActive: 0 }))

        await expect(databaseService.updateTransaction(OTHER, 1, { accountId: OTHER })).rejects.toThrow('SBI is inactive')
        expect(transactionModel.update).not.toHaveBeenCalled()
    })

    test('balance changes reach a deleted account', async () => {
        accountModel.updateBalanceInternal.mockRestore()
        const query = jest.fn().mockResolvedValueOnce([{ affectedRows: 1 }]).mockResolvedValueOnce([[{ balance: 1 }]])
        await accountModel.updateBalanceInternal(1, 1, 5, { query })
        expect(query.mock.calls[0][0]).not.toContain('isDeleted')
    })

    test('a refusal keeps its own status instead of 500', () => {
        const next = jest.fn()
        const error = Object.assign(new Error('HDFC is inactive'), { clientStatus: 400 })
        httpError(next, error, { method: 'POST', originalUrl: '/x' }, 500)
        expect(next.mock.calls[0][0].statusCode).toBe(400)
    })
})
