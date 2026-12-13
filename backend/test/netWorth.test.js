import { jest, describe, test, expect, afterEach } from '@jest/globals'
import pool from '../src/config/database.js'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import assetModel from '../src/model/assetModel.js'
import transactionModel from '../src/model/transactionModel.js'
import loanModel from '../src/model/loanModel.js'
import loanScheduleModel from '../src/model/loanScheduleModel.js'
import formalLoanModel from '../src/model/formalLoanModel.js'
import partyModel from '../src/model/partyModel.js'

afterEach(() => jest.restoreAllMocks())

const connect = () => {
    const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
    return connection
}

describe('deleting an asset', () => {
    // A car bought for 8,40,000 out of the bank (account 1); the purchase is transaction 9
    const purchase = { id: 9, publicId: 'tx', type: 'expense', amount: '840000.00', accountId: 1, title: 'Asset Purchase: Car', date: new Date() }

    const setUp = ({ transactionId = 9, purchaseRow = purchase } = {}) => {
        const connection = connect()
        jest.spyOn(assetModel, 'findByPublicIdInternal').mockResolvedValue({ id: 5 })
        jest.spyOn(assetModel, 'findByIdInternal').mockResolvedValue({ id: 5, transactionId })
        const find = jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(purchaseRow)
        jest.spyOn(loanScheduleModel, 'findByTransactionIdInternal').mockResolvedValue(null)
        jest.spyOn(accountModel, 'findByIdInternal').mockResolvedValue({ id: 1, type: 'BANK' })
        const refund = jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue()
        const hide = jest.spyOn(transactionModel, 'deleteInternal').mockResolvedValue(true)
        jest.spyOn(loanModel, 'deleteByTransactionIdInternal').mockResolvedValue(true)
        jest.spyOn(assetModel, 'deleteByTransactionId').mockResolvedValue(true)
        const remove = jest.spyOn(assetModel, 'delete').mockResolvedValue(true)
        return { connection, find, refund, hide, remove }
    }

    test('the money it cost goes back to the account', async () => {
        const { connection, refund, hide, remove } = setUp()

        expect(await databaseService.deleteAsset('asset-1', 7)).toBe(true)

        expect(refund).toHaveBeenCalledTimes(1)
        expect(refund).toHaveBeenCalledWith(1, 7, '840000.00', connection)
        expect(hide).toHaveBeenCalledWith(9, 7, connection)
        expect(remove).toHaveBeenCalledWith('asset-1', 7, connection)
        expect(connection.commit).toHaveBeenCalled()
    })

    test('a purchase that was already deleted is not refunded a second time', async () => {
        const { refund, remove } = setUp({ purchaseRow: null })

        expect(await databaseService.deleteAsset('asset-1', 7)).toBe(true)

        expect(refund).not.toHaveBeenCalled()
        expect(remove).toHaveBeenCalled()
    })

    test('an asset bought with no account has nothing to give back', async () => {
        const { find, refund, remove } = setUp({ transactionId: null })

        expect(await databaseService.deleteAsset('asset-1', 7)).toBe(true)

        expect(find).not.toHaveBeenCalled()
        expect(refund).not.toHaveBeenCalled()
        expect(remove).toHaveBeenCalled()
    })

    test('someone else\'s asset is not found and nothing moves', async () => {
        const { refund, remove } = setUp()
        assetModel.findByPublicIdInternal.mockResolvedValue(null)

        expect(await databaseService.deleteAsset('asset-1', 7)).toBe(false)

        expect(refund).not.toHaveBeenCalled()
        expect(remove).not.toHaveBeenCalled()
    })

    test('a failure after the refund rolls the refund back too', async () => {
        const { connection, refund, hide, remove } = setUp()
        hide.mockRejectedValue(new Error('db down'))

        await expect(databaseService.deleteAsset('asset-1', 7)).rejects.toThrow('db down')

        expect(refund).toHaveBeenCalled() // the refund was written first...
        expect(connection.rollback).toHaveBeenCalled() // ...and goes with the rest
        expect(connection.commit).not.toHaveBeenCalled()
        expect(remove).not.toHaveBeenCalled()
    })
})

describe('net worth overview', () => {
    const overview = (accounts, { assets = [], loans = [], parties = [] } = {}) => {
        jest.spyOn(assetModel, 'findAll').mockResolvedValue(assets)
        jest.spyOn(accountModel, 'findByUserId').mockResolvedValue(accounts)
        jest.spyOn(formalLoanModel, 'findAll').mockResolvedValue(loans)
        jest.spyOn(partyModel, 'findByUserId').mockResolvedValue(parties)
        return databaseService.getNetWorthOverview(7)
    }
    const acc = (type, balance) => ({ type, balance })

    test('a bank account below zero is something you owe, not zero', async () => {
        const result = await overview([acc('BANK', '10000.00'), acc('BANK', '-2500.00')])

        expect(result.liquidAssets).toBe(10000)
        expect(result.overdrawn).toBe(2500)
        expect(result.totalLiabilities).toBe(2500)
        expect(result.netWorth).toBe(7500)
    })

    test('every kind of account adds up to its plain balance, and the parts add up to the total', async () => {
        const accounts = [acc('BANK', '10000.00'), acc('BANK', '-2500.00'), acc('CREDIT_CARD', '-4000.00'), acc('CREDIT_CARD', '300.00'), acc('INVESTMENT', '50000.00'), acc('INVESTMENT', '-1000.00'), acc('CASH', '0.00')]
        const result = await overview(accounts, {
            assets: [{ currentValue: '300000.00' }],
            loans: [{ outstandingBalance: '100000.00' }],
            parties: [{ netDebt: '2000.00' }, { netDebt: '-500.00' }]
        })

        const plainSum = 10000 - 2500 - 4000 + 300 + 50000 - 1000
        expect(result.overdrawn).toBe(3500)
        expect(result.breakdown.overdrawn).toBe(3500)
        expect(result.totalLiabilities).toBe(result.breakdown.formalLoans + result.breakdown.creditCardDebt + result.breakdown.informalDebt + result.overdrawn)
        // take away what is not an account (assets, loans, what people owe or are owed) and only the balances are left
        expect(result.netWorth - 300000 + 100000 - 2000 + 500).toBeCloseTo(plainSum, 2)
        expect(result.netWorth).toBe(254300)
    })

    test('a user with nothing is worth nothing', async () => {
        expect(await overview([])).toMatchObject({ netWorth: 0, totalAssets: 0, totalLiabilities: 0, overdrawn: 0 })
    })
})
