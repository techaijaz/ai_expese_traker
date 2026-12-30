import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import databaseService, { entryEffects } from '../src/service/databaseService.js'
import accountModel from '../src/model/accountModel.js'
import transactionModel from '../src/model/transactionModel.js'
import categoryModel from '../src/model/categoryModel.js'
import partyModel from '../src/model/partyModel.js'
import loanModel from '../src/model/loanModel.js'
import loanScheduleModel from '../src/model/loanScheduleModel.js'
import assetModelRef from '../src/model/assetModel.js'
import formalLoanModel from '../src/model/formalLoanModel.js'
import pool from '../src/config/database.js'
import { validationTransactionBody, validationUpdateTransactionBody } from '../src/service/validationService.js'

const USER = 'user-1'
const UUID = '550e8400-e29b-41d4-a716-446655440000'

// A small in-memory book: accounts by id, one existing entry, and the rows the entry's category and person point at.
// `ownRows` is what the "own category / person" lookup finds (it includes deleted rows).
function setup({ old, accounts, ownRows = {}, emi = null, prepayment = false }) {
    const book = Object.fromEntries(Object.entries(accounts).map(([id, a]) => [id, { id: Number(id), isActive: 1, isDeleted: 0, name: `Acc${id}`, ...a }]))
    const connection = {
        query: jest.fn(async (sql, values) => {
            const m = /FROM (categories|parties) WHERE id = \?/.exec(sql)
            return [m ? (ownRows[m[1]] && ownRows[m[1]].id === values[0] ? [ownRows[m[1]]] : []) : []]
        }),
        beginTransaction: jest.fn(),
        commit: jest.fn(),
        rollback: jest.fn(),
        release: jest.fn()
    }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
    jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue({ id: 9, publicId: 'tx', date: new Date(), title: 'Entry', ...old })
    jest.spyOn(accountModel, 'findByIdInternal').mockImplementation(async (id) => (book[id] ? { ...book[id] } : null))
    jest.spyOn(accountModel, 'findByPublicIdInternal').mockImplementation(async (pid) => {
        const a = Object.values(book).find((x) => x.publicId === pid)
        return a ? { ...a } : null
    })
    jest.spyOn(accountModel, 'updateBalanceInternal').mockImplementation(async (id, _u, amount) => {
        book[id].balance = Number(book[id].balance) + Number(amount)
        return { ...book[id] }
    })
    jest.spyOn(accountModel, 'updateInternal').mockResolvedValue(true)
    jest.spyOn(transactionModel, 'update').mockResolvedValue(true)
    jest.spyOn(transactionModel, 'findById').mockResolvedValue({ publicId: 'tx' })
    jest.spyOn(loanScheduleModel, 'findByTransactionIdInternal').mockResolvedValue(emi)
    jest.spyOn(formalLoanModel, 'isPrepayment').mockResolvedValue(prepayment)
    jest.spyOn(loanModel, 'findByTransactionIdInternal').mockResolvedValue(null)
    jest.spyOn(loanModel, 'deleteByTransactionIdInternal').mockResolvedValue(true)
    const netDebt = jest.spyOn(partyModel, 'updateNetDebtInternal').mockResolvedValue(true)
    jest.spyOn(categoryModel, 'findByPublicIdInternal').mockResolvedValue(null)
    jest.spyOn(partyModel, 'findByPublicIdInternal').mockResolvedValue(null)
    return { book, netDebt }
}

const edit = (payload, opts = { userEdit: true }) => databaseService.updateTransaction(9, USER, payload, null, opts)
const refused = async (promise, text, status = 400) => {
    const err = await promise.then(() => null, (e) => e)
    expect(err).not.toBeNull()
    expect(err.message).toMatch(text)
    if (status) expect(err.clientStatus).toBe(status)
}

describe('editing an entry: guards', () => {
    beforeEach(() => jest.restoreAllMocks())
    afterAll(async () => { await pool.end() })

    describe('from and to must differ', () => {
        test('the effects of a transfer to its own account net to zero', () => {
            expect(entryEffects({ type: 'transfer', amount: 100, accountId: 1, targetAccountId: 1 }).accounts).toEqual({ 1: 0 })
            expect(entryEffects({ type: 'transfer', amount: 100, accountId: 1, targetAccountId: 2 }).accounts).toEqual({ 1: -100, 2: 100 })
        })
        test('an edit that makes both sides the same account is refused, nothing moves', async () => {
            const { book } = setup({ old: { type: 'transfer', amount: 100, accountId: 1, targetAccountId: 2 }, accounts: { 1: { publicId: 'a', balance: 500, type: 'BANK' }, 2: { publicId: 'b', balance: 500, type: 'BANK' } } })
            await refused(edit({ targetAccountId: 'a' }), /two different accounts/)
            expect(book[1].balance).toBe(500)
            expect(book[2].balance).toBe(500)
        })
        test('changing only the from account onto the target is refused too', async () => {
            const { book } = setup({ old: { type: 'transfer', amount: 100, accountId: 1, targetAccountId: 2 }, accounts: { 1: { publicId: 'a', balance: 500, type: 'BANK' }, 2: { publicId: 'b', balance: 500, type: 'BANK' } } })
            await refused(edit({ accountId: 'b' }), /two different accounts/)
            expect(book[2].balance).toBe(500)
        })
        test('create refuses it as well', async () => {
            setup({ old: {}, accounts: { 1: { publicId: 'a', balance: 500, type: 'BANK' } } })
            await refused(databaseService.createTransaction({ userId: USER, type: 'transfer', amount: 10, accountId: 'a', targetAccountId: 'a', title: 'Move', date: new Date() }), /two different accounts/)
        })
    })

    describe('EMI and prepayment', () => {
        const accounts = { 1: { publicId: 'a', balance: 500, type: 'BANK' } }
        test('an EMI cannot be edited, even by title, and nothing moves', async () => {
            const { book } = setup({ old: { type: 'repayment', debtType: 'REPAY_OUT', amount: 100, accountId: 1 }, accounts, emi: { id: 5, loanId: 2 } })
            await refused(edit({ title: 'Renamed' }), /Delete it and pay the instalment again/, 409)
            expect(book[1].balance).toBe(500)
            expect(transactionModel.update).not.toHaveBeenCalled()
        })
        test('a prepayment cannot be edited', async () => {
            setup({ old: { type: 'repayment', debtType: 'REPAY_OUT', amount: 100, accountId: 1, title: 'Prepayment - HDFC' }, accounts, prepayment: true })
            await refused(edit({ amount: 50 }), /prepayment/, 409)
        })
        test('the account, loan and asset screens still edit their own entries (no userEdit)', async () => {
            setup({ old: { type: 'repayment', debtType: 'REPAY_OUT', amount: 100, accountId: 1 }, accounts, emi: { id: 5 } })
            await expect(edit({ title: 'Renamed' }, { userEdit: false })).resolves.toBeTruthy()
        })
    })

    describe('an edit by hand cannot take an account below what it can hold', () => {
        const income = { type: 'income', amount: 100, accountId: 1 }
        test('income lowered so the account ends at exactly zero is allowed', async () => {
            const { book } = setup({ old: income, accounts: { 1: { publicId: 'a', balance: 100, type: 'BANK' } } })
            await edit({ amount: 0.01 })
            expect(book[1].balance).toBeCloseTo(0.01)
            jest.restoreAllMocks()
            const exact = setup({ old: income, accounts: { 1: { publicId: 'a', balance: 90, type: 'BANK' } } })
            await edit({ amount: 10 })
            expect(exact.book[1].balance).toBe(0)
        })
        test('income lowered below zero is refused', async () => {
            const { book } = setup({ old: income, accounts: { 1: { publicId: 'a', balance: 60, type: 'BANK' } } })
            await refused(edit({ amount: 10 }), /below zero/)
            expect(book[1].balance).toBe(60)
        })
        test('income moved to another account is refused when the old one cannot give it back', async () => {
            const { book } = setup({ old: income, accounts: { 1: { publicId: 'a', balance: 40, type: 'BANK' }, 2: { publicId: 'b', balance: 0, type: 'BANK' } } })
            await refused(edit({ accountId: 'b' }), /Acc1 below zero/)
            expect(book[1].balance).toBe(40)
            expect(book[2].balance).toBe(0)
        })
        test('a transfer target that would be lowered below zero is refused', async () => {
            setup({ old: { type: 'transfer', amount: 100, accountId: 1, targetAccountId: 2 }, accounts: { 1: { publicId: 'a', balance: 900, type: 'BANK' }, 2: { publicId: 'b', balance: 30, type: 'BANK' } } })
            await refused(edit({ amount: 10 }), /Acc2 below zero/)
        })
        test('an investment target cannot be cut below zero (no money made by the floor)', async () => {
            const { book } = setup({ old: { type: 'transfer', amount: 1000, accountId: 1, targetAccountId: 2 }, accounts: { 1: { publicId: 'a', balance: 0, type: 'BANK' }, 2: { publicId: 'f', balance: 300, type: 'INVESTMENT' } } })
            await refused(edit({ amount: 500 }), /Acc2 below zero/)
            expect(book[1].balance).toBe(0)
        })
        test('BORROWED and REPAY_IN lowered are checked as money in', async () => {
            setup({ old: { type: 'debt', debtType: 'BORROWED', amount: 100, accountId: 1, partyId: 7 }, accounts: { 1: { publicId: 'a', balance: 20, type: 'BANK' } } })
            await refused(edit({ amount: 10 }), /below zero/)
        })
        test('a card stops at its limit, a card with no limit does not', async () => {
            setup({ old: { type: 'income', amount: 100, accountId: 1 }, accounts: { 1: { publicId: 'a', balance: -950, type: 'CREDIT_CARD', creditLimit: 1000 } } })
            await refused(edit({ amount: 10 }), /credit limit/)
            jest.restoreAllMocks()
            const { book } = setup({ old: { type: 'income', amount: 100, accountId: 1 }, accounts: { 1: { publicId: 'a', balance: -950, type: 'CREDIT_CARD', creditLimit: 0 } } })
            await edit({ amount: 10 })
            expect(book[1].balance).toBe(-1040)
        })
        test('a card edit that lands exactly on its limit is allowed (no float noise)', async () => {
            const { book } = setup({ old: { type: 'income', amount: 0.3, accountId: 1 }, accounts: { 1: { publicId: 'a', balance: -999.9, type: 'CREDIT_CARD', creditLimit: 1000 } } })
            await edit({ amount: 0.2 })
            expect(book[1].balance).toBeCloseTo(-1000)
        })
        test('a title-only edit passes even on an account already below zero', async () => {
            const { book } = setup({ old: income, accounts: { 1: { publicId: 'a', balance: -50, type: 'BANK' } } })
            await edit({ title: 'Renamed' })
            expect(book[1].balance).toBe(-50)
        })
        test('raising income, or editing without userEdit, is not blocked', async () => {
            const { book } = setup({ old: income, accounts: { 1: { publicId: 'a', balance: 10, type: 'BANK' } } })
            await edit({ amount: 500 })
            expect(book[1].balance).toBe(410)
            jest.restoreAllMocks()
            const other = setup({ old: income, accounts: { 1: { publicId: 'a', balance: 10, type: 'BANK' } } })
            await edit({ amount: 5 }, { userEdit: false }) // opening-balance and loan screens
            expect(other.book[1].balance).toBe(-85)
        })
    })

    describe('an entry keeps its own person and category', () => {
        const debt = { type: 'debt', debtType: 'LENT', amount: 100, accountId: 1, partyId: 7, categoryId: 3 }
        const accounts = { 1: { publicId: 'a', balance: 500, type: 'BANK' } }
        const own = { parties: { id: 7, publicId: 'party-pub' }, categories: { id: 3, publicId: 'cat-pub' } }
        const saved = () => transactionModel.update.mock.calls[0][2]
        test('deleted since: id left out, the link stays', async () => {
            const { netDebt } = setup({ old: debt, accounts, ownRows: { parties: own.parties } })
            await edit({ title: 'Renamed' })
            expect(saved().partyId).toBe(7)
            expect(loanModel.deleteByTransactionIdInternal).not.toHaveBeenCalled()
            expect(netDebt).not.toHaveBeenCalled()
        })
        test('deleted since: id sent again by the web form, the link stays', async () => {
            setup({ old: { ...debt, type: 'expense', debtType: null, partyId: null }, accounts, ownRows: { categories: own.categories } })
            await edit({ categoryId: 'cat-pub', amount: 20 })
            expect(saved().categoryId).toBe(3)
        })
        test('an unknown id is refused with 404, not dropped', async () => {
            setup({ old: debt, accounts, ownRows: own })
            await refused(edit({ partyId: UUID }), /Person not found/, 404)
            jest.restoreAllMocks()
            setup({ old: { ...debt, type: 'expense', debtType: null, partyId: null }, accounts, ownRows: own })
            await refused(edit({ categoryId: UUID }), /Category not found/, 404)
        })
        test('null still clears the category', async () => {
            setup({ old: { ...debt, type: 'expense', debtType: null, partyId: null }, accounts, ownRows: own })
            await edit({ categoryId: null })
            expect(saved().categoryId).toBeNull()
        })
    })

    describe('refusals are not server faults', () => {
        test('unknown account and missing target carry a client status', async () => {
            setup({ old: { type: 'expense', amount: 10, accountId: 1 }, accounts: { 1: { publicId: 'a', balance: 50, type: 'BANK' } } })
            await refused(edit({ accountId: UUID }), /Account not found/, 404)
            jest.restoreAllMocks()
            setup({ old: { type: 'expense', amount: 10, accountId: 1 }, accounts: { 1: { publicId: 'a', balance: 50, type: 'BANK' } } })
            await refused(edit({ type: 'transfer' }), /Target account required for transfer/, 400)
        })
    })

    describe('deleting an entry cannot take an account below what it can hold either', () => {
        const remove = () => databaseService.deleteTransaction(9, USER)
        const arrange = (old, accounts) => {
            const r = setup({ old, accounts })
            jest.spyOn(transactionModel, 'deleteInternal').mockResolvedValue(true)
            jest.spyOn(assetModelRef, 'deleteByTransactionId').mockResolvedValue(true)
            return r
        }
        const income = { type: 'income', amount: 10000, accountId: 1 }

        test('an income whose money was spent since is refused, and nothing moves', async () => {
            const { book } = arrange(income, { 1: { publicId: 'a', balance: 8000, type: 'BANK' } })
            await refused(remove(), /below zero\. The money from this entry has already been used/)
            expect(book[1].balance).toBe(8000)
            expect(transactionModel.deleteInternal).not.toHaveBeenCalled()
        })
        test('an income that is all still there can be deleted, down to exactly zero', async () => {
            const { book } = arrange(income, { 1: { publicId: 'a', balance: 10000, type: 'BANK' } })
            await remove()
            expect(book[1].balance).toBe(0)
            expect(transactionModel.deleteInternal).toHaveBeenCalled()
        })
        test('a loan received (BORROWED) and a transfer target are checked the same way', async () => {
            arrange({ type: 'debt', debtType: 'BORROWED', amount: 500, accountId: 1, partyId: 7 }, { 1: { publicId: 'a', balance: 100, type: 'BANK' } })
            await refused(remove(), /below zero/)
            jest.restoreAllMocks()
            arrange({ type: 'transfer', amount: 500, accountId: 1, targetAccountId: 2 }, { 1: { publicId: 'a', balance: 0, type: 'BANK' }, 2: { publicId: 'b', balance: 100, type: 'BANK' } })
            await refused(remove(), /Acc2 below zero/)
        })
        test('an investment marked down says so, not that the money was spent', async () => {
            const { book } = arrange({ type: 'income', amount: 1000, accountId: 1 }, { 1: { publicId: 'f', balance: 600, type: 'INVESTMENT' } })
            await refused(remove(), /worth less than this entry now\. Update its value first/)
            expect(book[1].balance).toBe(600)
            expect(transactionModel.deleteInternal).not.toHaveBeenCalled()
        })
        test('a card may go to its limit but not past it', async () => {
            arrange({ type: 'income', amount: 100, accountId: 1 }, { 1: { publicId: 'a', balance: -950, type: 'CREDIT_CARD', creditLimit: 1000 } })
            await refused(remove(), /credit limit/)
        })
        test('deleting an expense, or a transfer to oneself, only gives money back', async () => {
            const { book } = arrange({ type: 'expense', amount: 50, accountId: 1 }, { 1: { publicId: 'a', balance: 0, type: 'BANK' } })
            await remove()
            expect(book[1].balance).toBe(50)
            jest.restoreAllMocks()
            const same = arrange({ type: 'transfer', amount: 70, accountId: 1, targetAccountId: 1 }, { 1: { publicId: 'a', balance: 5, type: 'BANK' } })
            await remove()
            expect(same.book[1].balance).toBe(5)
        })
    })

    describe('what the request may carry', () => {
        const base = { date: new Date(), accountId: UUID, type: 'expense', amount: 5, title: 'Tea' }
        test('description is dropped, not saved into a column that does not exist', () => {
            const create = validationTransactionBody.validate({ ...base, description: 'x' })
            expect(create.error).toBeUndefined()
            expect(create.value.description).toBeUndefined()
            const update = validationUpdateTransactionBody.validate({ description: 'x', title: 'Tea' })
            expect(update.value.description).toBeUndefined()
        })
        test('interest rate stays inside what the column holds', () => {
            expect(validationUpdateTransactionBody.validate({ interestRate: 12.5 }).error).toBeUndefined()
            expect(validationUpdateTransactionBody.validate({ interestRate: 1000 }).error).toBeDefined()
            expect(validationUpdateTransactionBody.validate({ interestRate: -1 }).error).toBeDefined()
            expect(validationTransactionBody.validate({ ...base, interestRate: 101 }).error).toBeDefined()
        })
    })
})
