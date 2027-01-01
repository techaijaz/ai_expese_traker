import { jest, describe, test, expect, afterEach } from '@jest/globals'
import pool from '../src/config/database.js'
import databaseService from '../src/service/databaseService.js'
import splitEventModel from '../src/model/splitEventModel.js'
import splitTransactionModel from '../src/model/splitTransactionModel.js'
import transactionModel from '../src/model/transactionModel.js'
import loanScheduleModel from '../src/model/loanScheduleModel.js'
import formalLoanModel from '../src/model/formalLoanModel.js'
import { spendsFor } from '../src/service/splitAccess.js'
import { editSpend, deleteSpend } from '../src/controller/splitEventController.js'

const EVENT = '7a1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6d'
const SPEND = '8b2d3c2f-0b4e-4d2f-9a31-2e3f4a5b6c7e'
const ACCOUNT = '6f1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6c'
const CATEGORY = '9c3e4d3a-1c5f-4e3a-8b42-3f4a5b6c7d8f'

const connect = () => {
    const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
    jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
    return connection
}
const response = () => {
    const res = { status: jest.fn(), json: jest.fn() }
    res.status.mockReturnValue(res)
    return res
}
afterEach(() => jest.restoreAllMocks())

const request = (body, viewer = 'sam') => ({ params: { id: EVENT, spendId: SPEND }, body, authenticatedUser: { publicId: viewer, id: 7 } })
const open = ({ status = 'active', spend = { split_tx_id: SPEND, event_id: EVENT, transaction_id: 't1', paid_by: 'sam' } } = {}) => {
    const connection = connect()
    jest.spyOn(splitEventModel, 'lockStatus').mockResolvedValue(status)
    const find = jest.spyOn(splitTransactionModel, 'findSpend').mockResolvedValue(spend)
    return { connection, find }
}

describe('editing a spend from the event', () => {
    test('changes only what was sent, on the same connection, and keeps the Transactions-page guard out of the way', async () => {
        const { connection } = open()
        const update = jest.spyOn(databaseService, 'updateTransaction').mockResolvedValue({ updatedAccounts: [] })
        jest.spyOn(transactionModel, 'findByPublicIdInternal').mockResolvedValue({ publicId: 't1', title: 'Hotel', amount: 5000, type: 'expense', date: '2026-12-01' })
        const res = response()
        await editSpend(request({ amount: 5000, description: 'Hotel room' }), res, jest.fn())
        // userEdit is not passed: that is what would refuse a split spend
        expect(update).toHaveBeenCalledWith('t1', 7, { amount: 5000, title: 'Hotel room' }, connection)
        expect(connection.commit).toHaveBeenCalled()
        expect(res.status).toHaveBeenCalledWith(200)
    })

    test('an account and category change goes through as ids; type, notes and person never do', async () => {
        const { connection } = open()
        const update = jest.spyOn(databaseService, 'updateTransaction').mockResolvedValue({})
        jest.spyOn(transactionModel, 'findByPublicIdInternal').mockResolvedValue({ publicId: 't1' })
        await editSpend(request({ accountId: ACCOUNT, categoryId: CATEGORY }), response(), jest.fn())
        expect(update).toHaveBeenCalledWith('t1', 7, { accountId: ACCOUNT, categoryId: CATEGORY }, connection)
        const refused = response()
        await editSpend(request({ amount: 5, type: 'income' }), refused, jest.fn())
        expect(refused.status).toHaveBeenCalledWith(422)
    })

    test('nothing to change is a 422', async () => {
        open()
        const res = response()
        await editSpend(request({}), res, jest.fn())
        expect(res.status).toHaveBeenCalledWith(422)
    })

    test.each([
        ['another member', { split_tx_id: SPEND, event_id: EVENT, transaction_id: 't1', paid_by: 'riya' }, 403],
        ['a spend that is not in this event or is already removed', null, 404]
    ])('%s is refused and no money moves', async (_, spend, code) => {
        open({ spend })
        const update = jest.spyOn(databaseService, 'updateTransaction').mockResolvedValue({})
        const res = response()
        await editSpend(request({ amount: 1 }, 'admin'), res, jest.fn())
        expect(res.status).toHaveBeenCalledWith(code)
        expect(update).not.toHaveBeenCalled()
    })

    test('a completed event cannot be changed: its debts are already written', async () => {
        open({ status: 'completed' })
        const update = jest.spyOn(databaseService, 'updateTransaction').mockResolvedValue({})
        const res = response()
        await editSpend(request({ amount: 1 }), res, jest.fn())
        expect(res.status).toHaveBeenCalledWith(400)
        expect(update).not.toHaveBeenCalled()
    })

    test('a refusal from the money rules (below zero, inactive account) comes back as the server wrote it', async () => {
        open()
        jest.spyOn(transactionModel, 'findByPublicIdInternal').mockResolvedValue({ publicId: 't1' })
        jest.spyOn(databaseService, 'updateTransaction').mockRejectedValue(Object.assign(new Error('This would take HDFC below zero.'), { clientStatus: 400 }))
        const res = response()
        await editSpend(request({ amount: 90000 }), res, jest.fn())
        expect(res.status).toHaveBeenCalledWith(400)
        expect(res.json).toHaveBeenCalledWith({ status: 'fail', message: 'This would take HDFC below zero.' })
    })
})

describe('deleting a spend from the event', () => {
    test('uses the open transaction, not a second connection that would wait on the user row this one holds', async () => {
        const { connection } = open()
        const remove = jest.spyOn(databaseService, 'deleteTransaction').mockResolvedValue(true)
        const res = response()
        await deleteSpend(request(undefined), res, jest.fn())
        expect(remove).toHaveBeenCalledWith('t1', 7, connection, { splitSpend: true })
        expect(pool.getConnection).toHaveBeenCalledTimes(1)
        expect(res.status).toHaveBeenCalledWith(200)
    })

    test.each([
        ['another member or the admin', { split_tx_id: SPEND, event_id: EVENT, transaction_id: 't1', paid_by: 'riya' }, 'active', 403],
        ['one already removed, so the account is not credited twice', null, 'active', 404],
        ['a completed event', { split_tx_id: SPEND, event_id: EVENT, transaction_id: 't1', paid_by: 'sam' }, 'completed', 400]
    ])('%s is refused', async (_, spend, status, code) => {
        open({ spend, status })
        const remove = jest.spyOn(databaseService, 'deleteTransaction').mockResolvedValue(true)
        const res = response()
        await deleteSpend(request(undefined, 'admin'), res, jest.fn())
        expect(res.status).toHaveBeenCalledWith(code)
        expect(remove).not.toHaveBeenCalled()
    })
})

describe('the Transactions-page guard and the event flag', () => {
    const linked = (status) => {
        jest.spyOn(splitTransactionModel, 'findEventOfTransaction').mockResolvedValue({ event_id: EVENT, name: 'Goa trip', status })
        jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue({ id: 5, publicId: 't1', amount: 900, type: 'expense', accountId: 3 })
        jest.spyOn(loanScheduleModel, 'findByTransactionIdInternal').mockResolvedValue(null)
        jest.spyOn(formalLoanModel, 'isPrepayment').mockResolvedValue(false)
    }

    test('an active event says where to edit or delete it; a completed one says it is final', async () => {
        linked('active')
        connect()
        await expect(databaseService.deleteTransaction(5, 1)).rejects.toMatchObject({ clientStatus: 409, message: expect.stringMatching(/open the event.*Goa trip|Goa trip.*open the event/i) })
        jest.restoreAllMocks()
        linked('completed')
        connect()
        await expect(databaseService.deleteTransaction(5, 1)).rejects.toMatchObject({ clientStatus: 409, message: expect.stringMatching(/completed.*can no longer be changed/i) })
    })

    test('with the event flag and an open connection the guard steps aside and no second connection is opened', async () => {
        linked('active')
        const connection = connect()
        connection.query.mockResolvedValue([[]])
        let refused
        try { await databaseService.deleteTransaction(5, 1, connection, { splitSpend: true }) } catch (err) { refused = err }
        expect(refused?.message || '').not.toContain('Goa trip') // the event guard did not speak; the money rules ran instead
        expect(pool.getConnection).not.toHaveBeenCalled()
    })
})

describe('what a member may see of another member\'s spend', () => {
    const rows = [
        { split_tx_id: 'a', paid_by: 'sam', amount: 10, accountPublicId: ACCOUNT, accountName: 'HDFC', categoryPublicId: CATEGORY },
        { split_tx_id: 'b', paid_by: 'riya', amount: 20, accountPublicId: 'other', accountName: 'SBI', categoryPublicId: 'c2' }
    ]

    test('account and category ids are sent only on the viewer\'s own rows', () => {
        const [mine, theirs] = spendsFor('sam', rows)
        expect(mine.accountPublicId).toBe(ACCOUNT)
        expect(mine.accountName).toBe('HDFC')
        expect(theirs).not.toHaveProperty('accountPublicId')
        expect(theirs).not.toHaveProperty('accountName')
        expect(theirs).not.toHaveProperty('categoryPublicId')
        expect(theirs.amount).toBe(20)
    })
})
