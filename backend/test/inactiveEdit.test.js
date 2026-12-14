import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import pool from '../src/config/database.js'

const errorOf = async (run) => {
    try {
        await run()
        return ''
    } catch (err) {
        return err.message
    }
}

describe('Editing an entry on an inactive account', () => {
    let account
    const old = { id: 9, publicId: 'tx', amount: '100.00', type: 'expense', accountId: 2, targetAccountId: null, title: 'Old', date: new Date() }

    beforeEach(() => {
        jest.restoreAllMocks()
        account = { id: 2, publicId: 'bank', type: 'BANK', name: 'Old bank', balance: 5000, isActive: 0 }
        const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        jest.spyOn(accountModel, 'findByIdInternal').mockImplementation(async () => ({ ...account }))
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockImplementation(async () => ({ ...account }))
        jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue({ balance: 1 })
        jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old)
        jest.spyOn(transactionModel, 'update').mockResolvedValue(true)
        jest.spyOn(transactionModel, 'findById').mockResolvedValue(old)
    })
    afterAll(async () => {
        await pool.end()
    })

    const edit = (payload) => errorOf(() => databaseService.updateTransaction(9, 'u', payload))

    test.each([
        ['a new title', { title: 'Renamed' }],
        ['a new date', { date: new Date('2026-01-01') }],
        ['the same amount and type sent again, as a loan edit does', { amount: 100, type: 'expense' }]
    ])('allows %s', async (_, payload) => {
        expect(await edit(payload)).not.toMatch(/inactive/)
        expect(transactionModel.update).toHaveBeenCalled()
    })

    test.each([
        ['a bigger amount', { amount: 150 }],
        ['a smaller amount', { amount: 50 }],
        ['an expense turned into income', { type: 'income' }]
    ])('refuses %s, and moves nothing', async (_, payload) => {
        expect(await edit(payload)).toMatch(/Old bank is inactive/)
        expect(transactionModel.update).not.toHaveBeenCalled()
        expect(accountModel.updateBalanceInternal).not.toHaveBeenCalled()
    })

    describe('when the account was deleted', () => {
        const gone = /Old bank was deleted, so this entry can no longer be changed/

        test.each([
            ['a new title', { title: 'Renamed' }],
            ['a new amount', { amount: 150 }],
            ['the same amount sent again', { amount: 100, type: 'expense' }]
        ])('refuses %s, even though nothing in the money changes', async (_, payload) => {
            account.isDeleted = 1
            expect(await edit(payload)).toMatch(gone)
            expect(transactionModel.update).not.toHaveBeenCalled()
        })

        test('a transfer whose other side was deleted is frozen too', async () => {
            const other = { id: 3, publicId: 'wallet', type: 'WALLET', name: 'Wallet', balance: 50, isActive: 1, isDeleted: 0 }
            accountModel.findByIdInternal.mockImplementation(async (id) => (id === 3 ? { ...other } : { ...account, isDeleted: 1 }))
            transactionModel.findByIdInternal.mockResolvedValue({ ...old, type: 'transfer', accountId: 3, targetAccountId: 2 })
            expect(await edit({ title: 'Renamed' })).toMatch(gone)
        })
    })

    test('an active account can still have its amount changed', async () => {
        account.isActive = 1
        expect(await edit({ amount: 50 })).not.toMatch(/inactive/)
        expect(transactionModel.update).toHaveBeenCalled()
    })
})
