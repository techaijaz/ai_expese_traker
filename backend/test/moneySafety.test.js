import { jest, describe, test, it, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import loanModel from '../src/model/loanModel.js'
import assetModel from '../src/model/assetModel.js'
import partyModel from '../src/model/partyModel.js'
import pool from '../src/config/database.js'
import { validationTransactionBody, validationUpdateTransactionBody, validationSettingsBody, validationOnboardingCompleteBody } from '../src/service/validationService.js'

const connect = (rows = []) => {
    const connection = { query: jest.fn().mockResolvedValue([rows]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
    return connection
}

// An existing transfer of 100 from the bank (id 1) to the wallet (id 2)
const books = ({ bankBalance }) => {
    const old = { id: 9, publicId: 'tx', amount: '100.00', type: 'transfer', accountId: 1, targetAccountId: 2, title: 'Move', date: new Date() }
    const accounts = { 1: { id: 1, publicId: 'bank', type: 'BANK', balance: bankBalance, isActive: 1 }, 2: { id: 2, publicId: 'wallet', type: 'WALLET', balance: 100, isActive: 1 } }
    connect()
    jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old)
    jest.spyOn(accountModel, 'findByIdInternal').mockImplementation(async (id) => ({ ...accounts[id] }))
    jest.spyOn(accountModel, 'updateBalanceInternal').mockImplementation(async (id, _userId, amount) => {
        accounts[id].balance = Number(accounts[id].balance) + Number(amount)
        return { balance: accounts[id].balance }
    })
    jest.spyOn(transactionModel, 'update').mockResolvedValue(true)
    jest.spyOn(transactionModel, 'findById').mockResolvedValue(old)
}

// An investment that took in 1000 and was later marked down to 600
const markedDown = () => {
    const old = { id: 9, publicId: 'tx', amount: '1000.00', type: 'income', accountId: 1, targetAccountId: null, title: 'Buy', date: new Date() }
    const fund = { id: 1, publicId: 'fund', type: 'INVESTMENT', balance: 600, isActive: 1 }
    connect()
    jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old)
    jest.spyOn(accountModel, 'findByIdInternal').mockImplementation(async () => ({ ...fund }))
    jest.spyOn(accountModel, 'updateBalanceInternal').mockImplementation(async (_id, _userId, amount) => {
        fund.balance = Math.max(0, fund.balance + Number(amount))
        return { ...fund }
    })
    jest.spyOn(transactionModel, 'update').mockResolvedValue(true)
    jest.spyOn(transactionModel, 'findById').mockResolvedValue(old)
    return fund
}

const locksUserFirst = (connection) => {
    const [sql, values] = connection.query.mock.calls[0]
    expect(sql).toMatch(/FROM users WHERE id = \? FOR UPDATE/)
    expect(values).toEqual(['user-1'])
}

describe('Money safety', () => {
    beforeEach(() => jest.restoreAllMocks())
    afterAll(async () => {
        await pool.end()
    })

    test('login stops answering after ten tries from one address', async () => {
        for (let i = 0; i < 10; i += 1) {
            const attempt = await request(app).post('/api/v1/users/login').send({})
            expect(attempt.status).not.toBe(429)
        }
        const blocked = await request(app).post('/api/v1/users/login').send({})
        expect(blocked.status).toBe(429)
    })

    test('renaming an investment entry leaves the balance alone', async () => {
        const fund = markedDown()

        const { updatedAccounts } = await databaseService.updateTransaction(9, 'user-1', { title: 'Bought gold' })

        expect(fund.balance).toBe(600)
        expect(updatedAccounts).toEqual([expect.objectContaining({ publicId: 'fund', balance: 600 })])
    })

    test('changing an investment amount moves only the difference', async () => {
        const fund = markedDown()

        await databaseService.updateTransaction(9, 'user-1', { amount: 900 })

        expect(fund.balance).toBe(500)
    })

    test('moving a loan to another person moves what each owes', async () => {
        const fund = markedDown()
        Object.assign(await transactionModel.findByIdInternal(), { type: 'debt', debtType: 'LENT', amount: '100.00', partyId: 5 })
        jest.spyOn(partyModel, 'findByPublicIdInternal').mockResolvedValue({ id: 6 })
        jest.spyOn(partyModel, 'findByIdInternal').mockResolvedValue({ id: 5 })
        jest.spyOn(partyModel, 'updateNetDebtInternal').mockResolvedValue(true)
        jest.spyOn(loanModel, 'findByTransactionIdInternal').mockResolvedValue({ id: 3 })
        jest.spyOn(loanModel, 'updateInternal').mockResolvedValue(true)

        await databaseService.updateTransaction(9, 'user-1', { amount: 150, partyId: 'other' })

        expect(partyModel.updateNetDebtInternal.mock.calls.map(([id, , change]) => [id, change])).toEqual([[5, -100], [6, 150]])
        expect(fund.balance).toBe(550)
    })

    test('an edit cannot move more than the account holds', async () => {
        books({ bankBalance: 50 })

        await expect(databaseService.updateTransaction(9, 'user-1', { amount: 1000000 })).rejects.toThrow('Insufficient balance')

        expect(transactionModel.update).not.toHaveBeenCalled()
    })

    test('an overdrawn account can still have an old entry renamed', async () => {
        books({ bankBalance: -150 })

        await databaseService.updateTransaction(9, 'user-1', { title: 'Renamed' })

        expect(transactionModel.update).toHaveBeenCalled()
    })

    test.each([
        ['adding', () => databaseService.createTransaction({ userId: 'user-1', type: 'expense', amount: 1, accountId: 'x' })],
        ['editing', () => databaseService.updateTransaction(9, 'user-1', {})],
        ['deleting', () => databaseService.deleteTransaction(9, 'user-1')],
        ['paying an EMI', () => databaseService.payFormalLoanEMI('user-1', 's', 'a')]
    ])('%s waits for the user’s other money changes to finish', async (_name, change) => {
        const connection = connect()
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue(null)
        jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(null)
        jest.spyOn(loanModel, 'deleteByTransactionIdInternal').mockResolvedValue()
        jest.spyOn(assetModel, 'deleteByTransactionId').mockResolvedValue()

        await expect(change()).rejects.toThrow('not found')

        locksUserFirst(connection)
    })

    const entry = { date: new Date(), accountId: '3f2b6c1e-8a4d-4b7e-9c2a-1d5e6f7a8b9c', type: 'expense', title: 'Tea' }

    test.each([
        ['a new entry', (amount) => validationTransactionBody.validate({ ...entry, amount })],
        ['an edit', (amount) => validationUpdateTransactionBody.validate({ amount })]
    ])('%s is kept to whole paise, above zero', (_name, check) => {
        expect(check(10.005).value.amount).toBe(10.01)
        for (const amount of [0, 0.004, -5, 1e20]) expect(check(amount).error).toBeDefined()
    })
})

describe('decimal places are not a choice', () => {
    const preferences = { language: 'en', currency: 'INR', dateFormat: 'DD/MM/YYYY', theme: 'light', accentColor: 'orange', fiscalYear: 'APR-MAR' }

    it('ignores the value an older app still sends', () => {
        const { error, value } = validationSettingsBody.validate({ decimalPlaces: 0, currency: 'USD' })
        expect(error).toBeUndefined()
        expect(value).toEqual({ currency: 'USD' })
    })

    it('signs up without it', () => {
        expect(validationOnboardingCompleteBody.validate({ preferences }).error).toBeUndefined()
    })
})
