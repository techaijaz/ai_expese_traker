import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import assetModel from '../src/model/assetModel.js'
import pool from '../src/config/database.js'

const bank = { id: 2, publicId: 'bank', type: 'BANK', name: 'HDFC', balance: 5000, isActive: 1 }

const errorOf = async (run) => {
    try {
        await run()
        return ''
    } catch (err) {
        return err.message
    }
}

describe('The amount of an entry', () => {
    beforeEach(() => {
        jest.restoreAllMocks()
        const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockImplementation(async () => ({ ...bank }))
        jest.spyOn(accountModel, 'findByIdInternal').mockImplementation(async () => ({ ...bank }))
        jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue({ balance: 1 })
        jest.spyOn(transactionModel, 'create').mockResolvedValue({ id: 1 })
        jest.spyOn(transactionModel, 'update').mockResolvedValue(true)
        jest.spyOn(transactionModel, 'findById').mockResolvedValue({})
    })
    afterAll(async () => {
        await pool.end()
    })

    const add = (amount) => databaseService.createTransaction({ userId: 'u', type: 'income', amount, accountId: 'bank', title: 'Pay', date: new Date() })

    test.each([[-10], [0], [NaN], ['-5'], ['abc'], [null], [undefined]])('refuses an amount of %p, before any balance moves', async (amount) => {
        expect(await errorOf(() => add(amount))).toMatch(/more than zero/)
        expect(accountModel.updateBalanceInternal).not.toHaveBeenCalled()
    })

    test('an amount sent as text is used as a number', async () => {
        await add('10')
        expect(accountModel.updateBalanceInternal).toHaveBeenCalledWith(2, 'u', 10, expect.anything())
        expect(transactionModel.create.mock.calls[0][0].amount).toBe(10)
    })

    describe('editing', () => {
        const old = { id: 9, publicId: 'tx', amount: '100.00', type: 'income', accountId: 2, targetAccountId: null, title: 'Old', date: new Date() }

        test('refuses a negative amount', async () => {
            jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old)
            expect(await errorOf(() => databaseService.updateTransaction(9, 'u', { amount: -5 }))).toMatch(/cannot be negative/)
            expect(transactionModel.update).not.toHaveBeenCalled()
        })

        test('lets an opening balance be brought down to zero', async () => {
            jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old)
            expect(await errorOf(() => databaseService.updateTransaction(9, 'u', { amount: 0 }))).not.toMatch(/amount/)
            expect(transactionModel.update).toHaveBeenCalled()
        })

        test('an old row can still be renamed', async () => {
            jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue({ ...old, amount: '0.00' })
            expect(await errorOf(() => databaseService.updateTransaction(9, 'u', { title: 'Renamed' }))).not.toMatch(/more than zero/)
        })
    })

    test('an asset worth nothing is added without taking anything from the account', async () => {
        jest.spyOn(assetModel, 'create').mockResolvedValue({ id: 1 })
        await databaseService.createAsset({ userId: 'u', name: 'Gift', initialValue: 0, associatedAccountId: 'bank' })
        expect(transactionModel.create).not.toHaveBeenCalled()
        expect(assetModel.create.mock.calls[0][0].transactionId).toBeNull()
    })
})
