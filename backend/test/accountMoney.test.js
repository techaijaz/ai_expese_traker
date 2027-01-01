import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import loanModel from '../src/model/loanModel.js'
import assetModel from '../src/model/assetModel.js'
import loanScheduleModel from '../src/model/loanScheduleModel.js'
import formalLoanModel from '../src/model/formalLoanModel.js'
import splitTransactionModel from '../src/model/splitTransactionModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const call = (method, path, body) =>
    request(app)[method](`/api/v1${path}`).set('Cookie', ['accessToken=t']).send(body)

afterAll(async () => {
    jest.restoreAllMocks()
    await pool.end()
})

describe('Investment and opening balance on the account form', () => {
    // opened with 1,000, then 500 more transferred in, now worth 1,800
    const fund = { publicId: ID, type: 'INVESTMENT', name: 'Fund', balance: 1800, investedAmount: 1500, currentAmount: 1800, isActive: 1 }
    let create
    let update
    let moveOpening

    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        jest.spyOn(databaseService, 'countOtherAccounts').mockResolvedValue(0)
        jest.spyOn(databaseService, 'findAccountById').mockResolvedValue(fund)
        jest.spyOn(databaseService, 'findTransactionByTitle').mockResolvedValue({ publicId: 'open', amount: 1000 })
        create = jest.spyOn(databaseService, 'createAccountWithTransaction').mockResolvedValue(fund)
        update = jest.spyOn(databaseService, 'updateAccount').mockResolvedValue(fund)
        moveOpening = jest.spyOn(databaseService, 'updateTransaction').mockResolvedValue({})
    })

    test('a new investment with no current value is worth what was put in', async () => {
        const res = await call('post', '/accounts', { name: 'SIP', type: 'INVESTMENT', investedAmount: 5000 })

        expect(res.statusCode).toBe(201)
        expect(create.mock.calls[0][1]).toMatchObject({ balance: 5000, investedAmount: 5000, currentAmount: 5000 })
        expect(update).not.toHaveBeenCalled()
    })

    test('renaming an investment leaves its opening entry alone', async () => {
        const res = await call('patch', `/accounts/${ID}`, { name: 'Fund 2', balance: 1500, investedAmount: 1500, currentAmount: 1800 })

        expect(res.statusCode).toBe(200)
        expect(moveOpening).not.toHaveBeenCalled()
        expect(update.mock.calls[0][2]).toMatchObject({ investedAmount: 1500, currentAmount: 1800, balance: 1800 })
    })

    test('correcting the invested figure moves the opening entry by the same amount', async () => {
        await call('patch', `/accounts/${ID}`, { investedAmount: 1600, currentAmount: 1800 })

        expect(moveOpening).toHaveBeenCalledWith('open', user.id, expect.objectContaining({ amount: 1100 }), null, { userEdit: true })
    })
})

describe('Opening balance on the account form is an edit by hand', () => {
    const bank = { publicId: ID, type: 'BANK', name: 'HDFC', balance: 8000, isActive: 1 }
    let moveOpening

    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        jest.spyOn(databaseService, 'findAccountById').mockResolvedValue(bank)
        jest.spyOn(databaseService, 'findTransactionByTitle').mockResolvedValue({ publicId: 'open', amount: 10000 })
        jest.spyOn(databaseService, 'updateAccount').mockResolvedValue(bank)
        moveOpening = jest.spyOn(databaseService, 'updateTransaction')
    })

    test('lowering it goes through the same below-zero check, and the refusal reaches the person', async () => {
        // 10,000 in, 2,000 spent: setting the opening balance to 0 would leave the account at -2,000
        moveOpening.mockRejectedValue(Object.assign(new Error('This would take HDFC below zero.'), { clientStatus: 400 }))

        const res = await call('patch', `/accounts/${ID}`, { balance: 5000 })

        expect(moveOpening).toHaveBeenCalledWith('open', user.id, expect.objectContaining({ amount: 5000 }), null, { userEdit: true })
        expect(res.statusCode).toBe(400)
        expect(res.body.message).toMatch(/below zero/)
    })
})

describe('Invested amount after undoing a withdrawal bigger than it', () => {
    const connection = { beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn(), query: jest.fn() }
    const opening = { id: 1, publicId: 'open', type: 'income', amount: 1000, accountId: 1, targetAccountId: null }
    const withdrawal = { id: 2, publicId: ID, type: 'expense', amount: 1500, accountId: 1, targetAccountId: null }
    let rows
    let setInvested

    beforeEach(() => {
        jest.restoreAllMocks()
        rows = [opening, withdrawal]
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        jest.spyOn(splitTransactionModel, 'findEventOfTransaction').mockResolvedValue(null) // an ordinary entry, not a Bill Split spend
        jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue({ type: 'INVESTMENT', balance: 1500 })
        jest.spyOn(accountModel, 'findByIdInternal').mockResolvedValue({ id: 1, publicId: ID, type: 'INVESTMENT', balance: 0, isActive: 1 })
        setInvested = jest.spyOn(accountModel, 'updateInternal').mockResolvedValue(true)
        jest.spyOn(transactionModel, 'findByAccountInternal').mockImplementation(async () => rows)
        jest.spyOn(transactionModel, 'findByPublicIdInternal').mockResolvedValue(withdrawal)
        jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue(withdrawal)
        jest.spyOn(transactionModel, 'deleteInternal').mockResolvedValue(true)
        jest.spyOn(transactionModel, 'update').mockResolvedValue(true)
        jest.spyOn(transactionModel, 'findById').mockResolvedValue(withdrawal)
        jest.spyOn(loanScheduleModel, 'findByTransactionIdInternal').mockResolvedValue(null)
        jest.spyOn(formalLoanModel, 'isPrepayment').mockResolvedValue(false)
        jest.spyOn(loanModel, 'deleteByTransactionIdInternal').mockResolvedValue()
        jest.spyOn(assetModel, 'deleteByTransactionId').mockResolvedValue()
    })

    test('deleting it brings back only what had been invested', async () => {
        await databaseService.deleteTransaction(ID, 1)

        expect(setInvested).toHaveBeenCalledWith(1, 1, { investedAmount: 1000 }, connection)
    })

    test('lowering it keeps the invested amount at zero while it is still above it', async () => {
        await databaseService.updateTransaction(ID, 1, { amount: 1200 })

        expect(setInvested).toHaveBeenCalledWith(1, 1, { investedAmount: 0 }, connection)
    })

    test('leaves the figure alone when it never reached zero', async () => {
        rows = [opening, { ...withdrawal, amount: 400 }]
        transactionModel.findByIdInternal.mockResolvedValue({ ...withdrawal, amount: 400 })

        await databaseService.deleteTransaction(ID, 1)

        expect(setInvested).not.toHaveBeenCalled()
    })
})
