import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import loanScheduleModel from '../src/model/loanScheduleModel.js'
import formalLoanModel from '../src/model/formalLoanModel.js'
import loanModel from '../src/model/loanModel.js'
import assetModel from '../src/model/assetModel.js'
import zakatModel from '../src/model/zakatModel.js'
import pool from '../src/config/database.js'

const errorOf = async (run) => {
    try {
        await run()
        return ''
    } catch (err) {
        return err.message
    }
}

describe('Deleting an entry whose account is inactive', () => {
    let accounts
    const expense = { id: 9, publicId: 'tx', amount: '100.00', type: 'expense', accountId: 2, targetAccountId: null, title: 'Old', date: new Date() }

    beforeEach(() => {
        jest.restoreAllMocks()
        accounts = {
            2: { id: 2, publicId: 'bank', type: 'BANK', name: 'Old bank', balance: 5000, isActive: 0 },
            3: { id: 3, publicId: 'wallet', type: 'WALLET', name: 'Wallet', balance: 50, isActive: 1 }
        }
        const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        jest.spyOn(accountModel, 'findByIdInternal').mockImplementation(async (id) => (accounts[id] ? { ...accounts[id] } : null))
        jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue({ balance: 1 })
        jest.spyOn(accountModel, 'updateInternal').mockResolvedValue(true)
        jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(expense)
        jest.spyOn(transactionModel, 'findByPublicIdInternal').mockResolvedValue({ id: 9 })
        jest.spyOn(transactionModel, 'deleteInternal').mockResolvedValue(true)
        jest.spyOn(loanScheduleModel, 'findByTransactionIdInternal').mockResolvedValue(null)
        jest.spyOn(formalLoanModel, 'isPrepayment').mockResolvedValue(false)
        jest.spyOn(loanModel, 'deleteByTransactionIdInternal').mockResolvedValue(true)
        jest.spyOn(assetModel, 'deleteByTransactionId').mockResolvedValue(true)
    })
    afterAll(async () => {
        await pool.end()
    })

    const refused = (message) => {
        expect(message).toMatch(/is inactive\. Turn it back on to delete this/)
        expect(accountModel.updateBalanceInternal).not.toHaveBeenCalled()
        expect(transactionModel.deleteInternal).not.toHaveBeenCalled()
    }

    test('an expense on an inactive account is refused, and nothing moves', async () => {
        refused(await errorOf(() => databaseService.deleteTransaction('tx', 'u')))
    })

    test('a transfer into an inactive account is refused', async () => {
        transactionModel.findByIdInternal.mockResolvedValue({ ...expense, type: 'transfer', accountId: 3, targetAccountId: 2 })
        refused(await errorOf(() => databaseService.deleteTransaction('tx', 'u')))
    })

    test('a zakat payment paid from an inactive account cannot be removed', async () => {
        jest.spyOn(zakatModel, 'findPaymentInternal').mockResolvedValue({ transactionId: 9 })
        const del = jest.spyOn(zakatModel, 'deletePayment').mockResolvedValue(true)
        refused(await errorOf(() => databaseService.removeZakatPayment('u', 'p1')))
        expect(del).not.toHaveBeenCalled()
    })

    test('an asset bought from an inactive account cannot be removed', async () => {
        jest.spyOn(assetModel, 'findByPublicIdInternal').mockResolvedValue({ id: 5 })
        jest.spyOn(assetModel, 'findByIdInternal').mockResolvedValue({ id: 5, transactionId: 9 })
        const del = jest.spyOn(assetModel, 'delete').mockResolvedValue(true)
        refused(await errorOf(() => databaseService.deleteAsset('a1', 'u')))
        expect(del).not.toHaveBeenCalled()
    })

    test('an entry on an active account is deleted as before', async () => {
        accounts[2].isActive = 1
        expect(await errorOf(() => databaseService.deleteTransaction('tx', 'u'))).toBe('')
        expect(accountModel.updateBalanceInternal).toHaveBeenCalled()
        expect(transactionModel.deleteInternal).toHaveBeenCalled()
    })

    describe('on a deleted account', () => {
        const gone = /was deleted, so this entry can no longer be changed/

        beforeEach(() => {
            accounts[2].isDeleted = 1
        })

        test('an expense cannot be deleted, and nothing moves', async () => {
            const message = await errorOf(() => databaseService.deleteTransaction('tx', 'u'))
            expect(message).toMatch(gone)
            expect(accountModel.updateBalanceInternal).not.toHaveBeenCalled()
            expect(transactionModel.deleteInternal).not.toHaveBeenCalled()
        })

        test('a transfer whose other side is the deleted account cannot be deleted', async () => {
            transactionModel.findByIdInternal.mockResolvedValue({ ...expense, type: 'transfer', accountId: 3, targetAccountId: 2 })
            expect(await errorOf(() => databaseService.deleteTransaction('tx', 'u'))).toMatch(gone)
            expect(transactionModel.deleteInternal).not.toHaveBeenCalled()
        })

        test('a zakat payment paid from it cannot be removed', async () => {
            jest.spyOn(zakatModel, 'findPaymentInternal').mockResolvedValue({ transactionId: 9 })
            const del = jest.spyOn(zakatModel, 'deletePayment').mockResolvedValue(true)
            expect(await errorOf(() => databaseService.removeZakatPayment('u', 'p1'))).toMatch(gone)
            expect(del).not.toHaveBeenCalled()
        })

        test('an asset bought from it can still be removed, and nothing goes back', async () => {
            jest.spyOn(assetModel, 'findByPublicIdInternal').mockResolvedValue({ id: 5 })
            jest.spyOn(assetModel, 'findByIdInternal').mockResolvedValue({ id: 5, transactionId: 9 })
            const del = jest.spyOn(assetModel, 'delete').mockResolvedValue(true)
            expect(await errorOf(() => databaseService.deleteAsset('a1', 'u'))).toBe('')
            expect(del).toHaveBeenCalled()
            expect(accountModel.updateBalanceInternal).not.toHaveBeenCalled()
            expect(transactionModel.deleteInternal).not.toHaveBeenCalled()
        })

        test('an entry on a live account is still deleted', async () => {
            accounts[2].isDeleted = 0
            accounts[2].isActive = 1
            expect(await errorOf(() => databaseService.deleteTransaction('tx', 'u'))).toBe('')
            expect(transactionModel.deleteInternal).toHaveBeenCalled()
        })
    })
})
