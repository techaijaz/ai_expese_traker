import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import partyModel from '../src/model/partyModel.js'
import pool from '../src/config/database.js'
import { validationTransactionBody, validationUpdateTransactionBody } from '../src/service/validationService.js'

const bank = { id: 2, publicId: 'bank', type: 'BANK', name: 'HDFC', balance: 5000, isActive: 1 }

const errorOf = async (run) => {
    try {
        await run()
        return ''
    } catch (err) {
        return err.message
    }
}

describe('Loan and repayment direction', () => {
    beforeEach(() => {
        jest.restoreAllMocks()
        const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockImplementation(async () => ({ ...bank }))
        jest.spyOn(accountModel, 'findByIdInternal').mockImplementation(async () => ({ ...bank }))
        jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue({ balance: 1 })
        jest.spyOn(partyModel, 'findByPublicIdInternal').mockResolvedValue({ id: 5 })
        jest.spyOn(partyModel, 'updateNetDebtInternal').mockResolvedValue(true)
        jest.spyOn(transactionModel, 'create').mockResolvedValue({ id: 1 })
        jest.spyOn(transactionModel, 'update').mockResolvedValue(true)
        jest.spyOn(transactionModel, 'findById').mockResolvedValue({})
    })
    afterAll(async () => {
        await pool.end()
    })

    const add = (entry) => databaseService.createTransaction({ userId: 'u', amount: 10, accountId: 'bank', date: new Date(), ...entry })

    test.each([
        ['a repayment with a misspelt direction', { type: 'repayment', debtType: 'REPAY_OUTT' }],
        ['a repayment with no direction', { type: 'repayment', debtType: null }],
        ['a loan with the direction of a repayment', { type: 'debt', debtType: 'REPAY_OUT' }],
        ['a loan with no direction', { type: 'debt' }]
    ])('refuses %s, before any balance moves', async (_, entry) => {
        expect(await errorOf(() => add(entry))).toMatch(/needs a direction/)
        expect(accountModel.updateBalanceInternal).not.toHaveBeenCalled()
    })

    test.each(['REPAY_OUT', 'REPAY_IN', 'REPAYMENT_OUT', 'REPAYMENT_IN'])('accepts a repayment going %s', async (debtType) => {
        expect(await errorOf(() => add({ type: 'repayment', debtType }))).not.toMatch(/needs a direction/)
    })

    test('an expense that carries a loan direction is saved without it', async () => {
        await add({ type: 'expense', debtType: 'LENT', title: 'Lunch' })
        expect(transactionModel.create.mock.calls[0][0].debtType).toBeNull()
    })

    describe('editing', () => {
        const old = (over) => ({ id: 9, publicId: 'tx', amount: '100.00', type: 'repayment', debtType: null, accountId: 2, targetAccountId: null, title: 'Old', date: new Date(), ...over })

        test('an old row with an odd direction can still be renamed', async () => {
            jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old())
            expect(await errorOf(() => databaseService.updateTransaction(9, 'u', { title: 'Renamed' }))).not.toMatch(/needs a direction/)
        })

        test('a loan cannot be turned into a repayment without saying which way', async () => {
            jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(old({ type: 'debt', debtType: 'LENT' }))
            expect(await errorOf(() => databaseService.updateTransaction(9, 'u', { type: 'repayment' }))).toMatch(/needs a direction/)
            expect(transactionModel.update).not.toHaveBeenCalled()
        })
    })

    test('the request is rejected early when the direction is not one we know', () => {
        const body = { date: '2026-12-14', accountId: '550e8400-e29b-41d4-a716-446655440000', type: 'repayment', amount: 10, title: 'Paid', debtType: 'REPAY_OUTT' }
        expect(validationTransactionBody.validate(body).error).toBeTruthy()
        expect(validationUpdateTransactionBody.validate({ debtType: 'LEND' }).error).toBeTruthy()
        expect(validationTransactionBody.validate({ ...body, debtType: 'REPAY_OUT' }).error).toBeFalsy()
    })
})
