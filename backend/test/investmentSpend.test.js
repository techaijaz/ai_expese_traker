import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import recurringModel from '../src/model/recurringModel.js'
import pool from '../src/config/database.js'

const connect = () => {
    const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
}

const fund = { id: 1, publicId: 'fund', type: 'INVESTMENT', name: 'Mutual fund', balance: 5000, isActive: 1 }
const bank = { id: 2, publicId: 'bank', type: 'BANK', name: 'HDFC', balance: 5000, isActive: 1 }
const REFUSED = /is an investment account/

// What an entry says when asked to run; the investment rule is checked before any balance moves
const tryIt = async (run) => {
    try {
        await run()
        return ''
    } catch (err) {
        return err.message
    }
}

describe('Spending from an investment account', () => {
    beforeEach(() => {
        jest.restoreAllMocks()
        connect()
        const rows = { 1: fund, 2: bank, fund, bank }
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockImplementation(async (id) => ({ ...rows[id] }))
        jest.spyOn(accountModel, 'findByIdInternal').mockImplementation(async (id) => ({ ...rows[id] }))
        jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue({ balance: 1 })
        jest.spyOn(transactionModel, 'create').mockResolvedValue({ id: 1 })
        jest.spyOn(transactionModel, 'update').mockResolvedValue(true)
        jest.spyOn(transactionModel, 'findById').mockResolvedValue({})
    })
    afterAll(async () => {
        await pool.end()
    })

    test.each([
        ['an expense', { type: 'expense' }],
        ['a loan given', { type: 'debt', debtType: 'LENT' }],
        ['a loan repaid', { type: 'repayment', debtType: 'REPAY_OUT' }]
    ])('refuses %s from an investment', async (_, entry) => {
        const message = await tryIt(() => databaseService.createTransaction({ userId: 'u', amount: 10, accountId: 'fund', date: new Date(), ...entry }))
        expect(message).toMatch(REFUSED)
        expect(accountModel.updateBalanceInternal).not.toHaveBeenCalled()
    })

    test('an expense from a bank is not refused for this reason', async () => {
        const message = await tryIt(() => databaseService.createTransaction({ userId: 'u', type: 'expense', amount: 10, accountId: 'bank', date: new Date() }))
        expect(message).not.toMatch(REFUSED)
    })

    test('money can still be moved out of an investment to a bank', async () => {
        const message = await tryIt(() => databaseService.createTransaction({ userId: 'u', type: 'transfer', amount: 10, accountId: 'fund', targetAccountId: 'bank', date: new Date() }))
        expect(message).not.toMatch(REFUSED)
    })

    test('a balance correction on an investment is not refused', async () => {
        const message = await tryIt(() => databaseService.createTransaction({ userId: 'u', type: 'expense', amount: 10, accountId: 'fund', date: new Date() }, null, { correction: true }))
        expect(message).not.toMatch(REFUSED)
    })

    describe('editing', () => {
        const old = (over) => ({ id: 9, publicId: 'tx', amount: '100.00', type: 'expense', accountId: 1, targetAccountId: null, title: 'Old', date: new Date(), ...over })

        test('an old expense that already came from an investment can still be renamed', async () => {
            jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old())
            const message = await tryIt(() => databaseService.updateTransaction(9, 'u', { title: 'Renamed' }))
            expect(message).not.toMatch(REFUSED)
        })

        test('an expense cannot be moved onto an investment', async () => {
            jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old({ accountId: 2 }))
            const message = await tryIt(() => databaseService.updateTransaction(9, 'u', { accountId: 'fund' }))
            expect(message).toMatch(REFUSED)
            expect(transactionModel.update).not.toHaveBeenCalled()
        })

        test('an income entry cannot be turned into an expense on an investment', async () => {
            jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old({ type: 'income' }))
            const message = await tryIt(() => databaseService.updateTransaction(9, 'u', { type: 'expense' }))
            expect(message).toMatch(REFUSED)
        })
    })

    describe('a recurring rule', () => {
        const rule = { userId: 'u', title: 'SIP', amount: 100, type: 'EXPENSE', frequency: 'MONTHLY', startDate: '2026-12-01', nextDueDate: '2026-12-01' }

        test('refuses an expense that pays from an investment', async () => {
            jest.spyOn(recurringModel, 'create').mockResolvedValue({})
            expect(await tryIt(() => databaseService.createRecurring({ ...rule, accountId: 'fund' }))).toMatch(REFUSED)
            expect(recurringModel.create).not.toHaveBeenCalled()
        })

        test('allows a transfer into an investment', async () => {
            jest.spyOn(recurringModel, 'create').mockResolvedValue({})
            await databaseService.createRecurring({ ...rule, type: 'TRANSFER', accountId: 'bank', toAccountId: 'fund' })
            expect(recurringModel.create).toHaveBeenCalled()
        })

        test('an old rule that pays from an investment cannot be saved as it is, since it could never post', async () => {
            jest.spyOn(recurringModel, 'findById').mockResolvedValue({ type: 'EXPENSE', account: { publicId: 'fund' }, toAccount: null })
            jest.spyOn(recurringModel, 'update').mockResolvedValue({})
            expect(await tryIt(() => databaseService.updateRecurring('r', 'u', { accountId: 'fund', amount: 200 }))).toMatch(REFUSED)
            expect(recurringModel.update).not.toHaveBeenCalled()
        })

        test('a transfer or income rule on an investment cannot become an expense by changing only its type', async () => {
            jest.spyOn(recurringModel, 'findById').mockResolvedValue({ type: 'INCOME', account: { publicId: 'fund' }, toAccount: null })
            jest.spyOn(recurringModel, 'update').mockResolvedValue({})
            expect(await tryIt(() => databaseService.updateRecurring('r', 'u', { type: 'EXPENSE' }))).toMatch(REFUSED)
        })

        test('an expense rule on a bank can still be edited', async () => {
            jest.spyOn(recurringModel, 'findById').mockResolvedValue({ type: 'EXPENSE', account: { publicId: 'bank' }, toAccount: null })
            jest.spyOn(recurringModel, 'update').mockResolvedValue({})
            await databaseService.updateRecurring('r', 'u', { accountId: 'bank', amount: 200 })
            expect(recurringModel.update).toHaveBeenCalled()
        })

        test('a rule cannot be moved onto an investment', async () => {
            jest.spyOn(recurringModel, 'findById').mockResolvedValue({ type: 'EXPENSE', account: { publicId: 'bank' }, toAccount: null })
            jest.spyOn(recurringModel, 'update').mockResolvedValue({})
            expect(await tryIt(() => databaseService.updateRecurring('r', 'u', { accountId: 'fund' }))).toMatch(REFUSED)
        })
    })
})
