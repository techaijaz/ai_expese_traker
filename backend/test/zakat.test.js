import { jest, describe, test, expect, afterEach } from '@jest/globals'
import pool from '../src/config/database.js'
import databaseService from '../src/service/databaseService.js'
import zakatService from '../src/service/zakatService.js'
import accountModel from '../src/model/accountModel.js'
import assetModel from '../src/model/assetModel.js'
import partyModel from '../src/model/partyModel.js'
import categoryModel from '../src/model/categoryModel.js'
import transactionModel from '../src/model/transactionModel.js'
import loanModel from '../src/model/loanModel.js'
import loanScheduleModel from '../src/model/loanScheduleModel.js'
import zakatModel from '../src/model/zakatModel.js'
import { nisabOf, zakatOn, zakatDates, hijriOf } from '../src/util/zakatUtils.js'

afterEach(() => jest.restoreAllMocks())

describe('zakat maths', () => {
    test('silver nisab is 612.36 g at the price given, none without a price', () => {
        expect(nisabOf('silver', 105, null)).toBe(64297.8)
        expect(nisabOf('gold', 105, 7000)).toBe(612360)
        expect(nisabOf('silver', null, 7000)).toBeNull()
    })

    test('due case: net 8,09,000 over the nisab gives 20,225', () => {
        expect(zakatOn(809000, 64298)).toEqual({ due: true, zakat: 20225 })
    })

    test('not due case: debts above wealth', () => {
        expect(zakatOn(-60000, 64298)).toEqual({ due: false, zakat: 0 })
    })

    test('wealth exactly at the nisab is due; one paisa below is not', () => {
        expect(zakatOn(64298, 64298).due).toBe(true)
        expect(zakatOn(64297.99, 64298).due).toBe(false)
    })

    test('no price means nothing is decided', () => {
        expect(zakatOn(500000, null)).toEqual({ due: null, zakat: 0 })
    })
})

describe('zakat date', () => {
    test('1 Ramadan 1448 is 8 Feb 2027 (needs ICU)', () => {
        expect(hijriOf('2027-02-08')).toEqual({ day: 1, month: 9, year: 1448 })
    })

    test('finds the next date on or after today and the one a year before', () => {
        const d = zakatDates('2026-12-13', 9, 1)
        expect(d.next).toBe('2027-02-08')
        expect(d.hijri.year).toBe(1448)
        expect(d.previous).toBe('2026-02-18')
    })

    test('today is the zakat date', () => {
        expect(zakatDates('2027-02-08', 9, 1).next).toBe('2027-02-08')
    })
})

describe('zakatService.getZakat', () => {
    const setUp = ({ rules = {}, balance = 245000, loansDue = 256800, payments = [] } = {}) => {
        jest.spyOn(zakatModel, 'getRules').mockResolvedValue({
            silverPrice: 105, goldPrice: null, nisabBasis: 'silver', debtMode: 'dues_year', hijriMonth: 9, hijriDay: 1, counted: {}, ...rules
        })
        jest.spyOn(databaseService, 'getNetWorthOverview').mockResolvedValue({
            breakdown: { formalLoans: 420000, creditCardDebt: 38200, overdrawn: 6500, informalDebt: 12000 }
        })
        jest.spyOn(accountModel, 'findByUserId').mockResolvedValue([
            { publicId: 'a'.repeat(36), name: 'Kotak', type: 'BANK', balance },
            { publicId: 'b'.repeat(36), name: 'Zerodha', type: 'INVESTMENT', balance: 420000 },
            { publicId: 'c'.repeat(36), name: 'Card', type: 'CREDIT_CARD', balance: -38200 }
        ])
        jest.spyOn(assetModel, 'findAll').mockResolvedValue([
            { publicId: 'd'.repeat(36), name: 'Gold', type: 'GOLD', currentValue: 260000 },
            { publicId: 'e'.repeat(36), name: 'Honda City', type: 'VEHICLE', currentValue: 620000 }
        ])
        jest.spyOn(partyModel, 'findByUserId').mockResolvedValue([
            { publicId: 'f'.repeat(36), name: 'Ali', netDebt: 37500 },
            { publicId: 'g'.repeat(36), name: 'Bob', netDebt: -12000 }
        ])
        jest.spyOn(zakatModel, 'findPayments').mockResolvedValue(payments)
        return jest.spyOn(zakatModel, 'instalmentsDueBy').mockResolvedValue(loansDue)
    }

    test('counts cash, investments, gold and money owed; leaves the car out; takes away debts', async () => {
        setUp()
        const z = await zakatService.getZakat(1, '2026-12-13')
        expect(z.wealth).toBe(245000 + 420000 + 260000 + 37500)
        expect(z.debts).toMatchObject({ cards: 38200, overdrawn: 6500, informal: 12000, loans: 256800, total: 313500 })
        expect(z.net).toBe(962500 - 313500)
        expect(z.due).toBe(true)
        expect(z.items.find((i) => i.name === 'Honda City').counted).toBe(false)
    })

    test('money that will not come back (NPA) is not counted as wealth', async () => {
        setUp()
        partyModel.findByUserId.mockResolvedValue([{ publicId: 'f'.repeat(36), name: 'Ali', netDebt: 37500, isNpa: true }, { publicId: 'g'.repeat(36), name: 'Bob', netDebt: -12000 }])
        const z = await zakatService.getZakat(1, '2026-12-13')
        expect(z.wealth).toBe(245000 + 420000 + 260000)
    })

    test('a choice made by the person beats the default', async () => {
        setUp({ rules: { counted: { ['asset:' + 'e'.repeat(36)]: true, ['account:' + 'b'.repeat(36)]: false } } })
        const z = await zakatService.getZakat(1, '2026-12-13')
        expect(z.wealth).toBe(245000 + 260000 + 37500 + 620000)
    })

    test('loan debt follows the mode: dues now, dues for the year, or all that is left', async () => {
        const spy = setUp({ loansDue: 10 })
        expect((await zakatService.getZakat(1, '2026-12-13')).debts.loans).toBe(10)
        expect(spy).toHaveBeenLastCalledWith(1, '2027-12-13')
        setUp({ rules: { debtMode: 'dues' }, loansDue: 5 })
        const dues = jest.spyOn(zakatModel, 'instalmentsDueBy').mockResolvedValue(5)
        expect((await zakatService.getZakat(1, '2026-12-13')).debts.loans).toBe(5)
        expect(dues).toHaveBeenLastCalledWith(1, '2026-12-13')
        setUp({ rules: { debtMode: 'full' } })
        expect((await zakatService.getZakat(1, '2026-12-13')).debts.loans).toBe(420000)
    })

    test('without a price nothing is due and no nisab is shown', async () => {
        setUp({ rules: { silverPrice: null } })
        const z = await zakatService.getZakat(1, '2026-12-13')
        expect(z).toMatchObject({ nisab: null, due: null, zakat: 0 })
    })

    test('a payment made in Ramadan for last year is not this year\'s zakat, whatever its date', async () => {
        // 2026-03-01 falls after the 1447 zakat date (18 Feb 2026) yet is for 1447
        setUp({
            payments: [
                { id: '1', paidOn: '2026-03-01', amount: 10000, recipient: 'Last Ramadan', forHijriYear: 1447 },
                { id: '2', paidOn: '2026-12-01', amount: 4000, recipient: 'This year', forHijriYear: 1448 }
            ]
        })
        const z = await zakatService.getZakat(1, '2026-12-13')
        expect(z.payments.map((p) => p.thisYear)).toEqual([false, true])
        expect(z.given).toBe(4000)
        expect(z.base).toBe(z.net + 4000)
        expect(z.remaining).toBe(z.zakat - 4000)
    })

    test('addPayment keeps this or last year as a Hijri year', async () => {
        jest.spyOn(zakatModel, 'getRules').mockResolvedValue({ hijriMonth: 9, hijriDay: 1 })
        const record = jest.spyOn(databaseService, 'recordZakatPayment').mockResolvedValue('zp')
        await zakatService.addPayment(1, { forYear: 'last', amount: 1 }, '2026-12-13')
        expect(record).toHaveBeenLastCalledWith(1, { amount: 1, forHijriYear: 1447 })
        await zakatService.addPayment(1, { amount: 2 }, '2026-12-13')
        expect(record).toHaveBeenLastCalledWith(1, { amount: 2, forHijriYear: 1448 })
    })

    test('giving zakat does not lower what is due: the money given is put back', async () => {
        setUp()
        const before = await zakatService.getZakat(1, '2026-12-13')
        setUp({ balance: 235000, payments: [{ id: '1', paidOn: '2026-12-01', amount: 10000, recipient: 'x', forHijriYear: 1448 }] })
        const after = await zakatService.getZakat(1, '2026-12-13')
        expect(after.zakat).toBe(before.zakat)
        expect(after.remaining).toBe(before.zakat - 10000)
    })

    test('when wealth is below debts nothing is due and nothing is left to give', async () => {
        setUp({ balance: 1000 })
        jest.spyOn(assetModel, 'findAll').mockResolvedValue([])
        jest.spyOn(accountModel, 'findByUserId').mockResolvedValue([{ publicId: 'a'.repeat(36), name: 'Kotak', type: 'BANK', balance: 1000 }])
        const z = await zakatService.getZakat(1, '2026-12-13')
        expect(z).toMatchObject({ due: false, zakat: 0, remaining: 0 })
    })
})

describe('zakat given is an expense on an account', () => {
    const connect = () => {
        const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        return connection
    }
    const pay = { accountId: 'acc-1', paidOn: '2026-12-01', amount: 5000, recipient: 'Orphan fund', note: null }

    test('takes the money out of the chosen account and notes it, in one go', async () => {
        const connection = connect()
        jest.spyOn(categoryModel, 'findByName').mockResolvedValue({ publicId: 'cat-zakat' })
        const create = jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({ transaction: { id: 77 } })
        const note = jest.spyOn(zakatModel, 'addPayment').mockResolvedValue('zp-1')
        await databaseService.recordZakatPayment(1, pay)
        expect(create).toHaveBeenCalledWith(
            expect.objectContaining({ userId: 1, accountId: 'acc-1', type: 'expense', amount: 5000, date: '2026-12-01', title: 'Zakat - Orphan fund', categoryId: 'cat-zakat' }),
            connection
        )
        expect(note).toHaveBeenCalledWith(1, expect.objectContaining({ transactionId: 77, amount: 5000 }), connection)
        expect(connection.commit).toHaveBeenCalled()
    })

    test('a refused payment (not enough in the account) writes no note', async () => {
        const connection = connect()
        jest.spyOn(categoryModel, 'findByName').mockResolvedValue({ publicId: 'cat-zakat' })
        jest.spyOn(databaseService, 'createTransaction').mockRejectedValue(Object.assign(new Error('Insufficient balance'), { clientStatus: 400 }))
        const note = jest.spyOn(zakatModel, 'addPayment').mockResolvedValue('zp-1')
        await expect(databaseService.recordZakatPayment(1, pay)).rejects.toThrow('Insufficient balance')
        expect(note).not.toHaveBeenCalled()
        expect(connection.rollback).toHaveBeenCalled()
    })

    test('removing a payment puts the money back into the account', async () => {
        const connection = connect()
        jest.spyOn(zakatModel, 'findPaymentInternal').mockResolvedValue({ id: 3, transactionId: 77 })
        jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue({ id: 77, type: 'expense', amount: '5000.00', accountId: 1, date: new Date() })
        jest.spyOn(loanScheduleModel, 'findByTransactionIdInternal').mockResolvedValue(null)
        jest.spyOn(accountModel, 'findByIdInternal').mockResolvedValue({ id: 1, type: 'CASH' })
        const refund = jest.spyOn(accountModel, 'updateBalanceInternal').mockResolvedValue()
        jest.spyOn(transactionModel, 'deleteInternal').mockResolvedValue(true)
        jest.spyOn(loanModel, 'deleteByTransactionIdInternal').mockResolvedValue(true)
        jest.spyOn(assetModel, 'deleteByTransactionId').mockResolvedValue(true)
        const gone = jest.spyOn(zakatModel, 'deletePayment').mockResolvedValue()
        expect(await databaseService.removeZakatPayment(1, 'zp-1')).toBe(true)
        expect(refund).toHaveBeenCalledWith(1, 1, '5000.00', connection)
        expect(gone).toHaveBeenCalledWith(1, 'zp-1', connection)
    })
})
