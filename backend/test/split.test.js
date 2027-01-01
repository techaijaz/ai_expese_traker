import { jest, describe, test, expect, beforeEach, afterEach } from '@jest/globals'
import pool from '../src/config/database.js'
import databaseService from '../src/service/databaseService.js'
import splitSettlementService, { computeSettlement } from '../src/service/splitSettlementService.js'
import splitEventModel from '../src/model/splitEventModel.js'
import splitMemberModel from '../src/model/splitMemberModel.js'
import splitTransactionModel from '../src/model/splitTransactionModel.js'
import userModel from '../src/model/userModel.js'
import partyModel from '../src/model/partyModel.js'
import { addSpend, updateEventStatus, acceptInvite, listEvents } from '../src/controller/splitEventController.js'

const member = (user_id, status = 'accepted') => ({ id: user_id, user_id, status, user_name: user_id.toUpperCase() })
const spend = (paid_by, amount) => ({ paid_by, amount })
const paise = (settlements) => settlements.reduce((sum, s) => sum + Math.round(Number(s.amount) * 100), 0)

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

describe('computeSettlement', () => {
    test('100 split three ways settles to the exact paise', () => {
        const result = computeSettlement([member('a'), member('b'), member('c')], [spend('a', 100)])

        // the spare paisa goes to the first member by id, so shares are 33.34 / 33.33 / 33.33
        expect(result.memberBalances.map((m) => m.share)).toEqual([33.34, 33.33, 33.33])
        expect(result.memberBalances.reduce((sum, m) => sum + Math.round(m.balance * 100), 0)).toBe(0)
        expect(paise(result.settlements)).toBe(6666)
        expect(result.totalSpent).toBe(100)
    })

    test('the spare paisa goes to the creator, even when they are not first by id', () => {
        const result = computeSettlement([member('a'), member('b'), member('c')], [spend('a', 100)], 'c')

        expect(result.memberBalances.map((m) => m.share)).toEqual([33.33, 33.33, 33.34])
        expect(result.memberBalances.reduce((sum, m) => sum + Math.round(m.balance * 100), 0)).toBe(0)
    })

    test('two spare paise go to the creator first, then the lowest id', () => {
        const result = computeSettlement([member('a'), member('b'), member('c')], [spend('a', 100.01)], 'c')

        expect(result.memberBalances.map((m) => m.share)).toEqual([33.34, 33.33, 33.34])
    })

    test('a creator who is not in the split changes nothing', () => {
        const members = [member('a'), member('b'), member('c')]
        expect(computeSettlement(members, [spend('a', 100)], 'z')).toEqual(computeSettlement(members, [spend('a', 100)]))
        expect(computeSettlement([...members, member('c2', 'pending')], [spend('a', 100)], 'c2')).toEqual(computeSettlement(members, [spend('a', 100)]))
    })

    test('the same input always settles the same way', () => {
        const members = [member('c'), member('a'), member('b')]
        const spends = [spend('b', 10.01), spend('c', 0.02)]
        expect(computeSettlement(members, spends)).toEqual(computeSettlement([...members].reverse(), spends))
    })

    test('pending and rejected members do not share the bill', () => {
        const result = computeSettlement([member('a'), member('b'), member('c', 'pending'), member('d', 'rejected')], [spend('a', 100)])
        expect(result.memberBalances).toHaveLength(2)
        expect(result.settlements).toEqual([{ from: 'b', fromName: 'B', to: 'a', toName: 'A', amount: '50.00' }])
    })

    test('an even split with nothing owed has no settlements', () => {
        const result = computeSettlement([member('a'), member('b')], [spend('a', 10), spend('b', 10)])
        expect(result.settlements).toEqual([])
    })

    test('one paisa owed is still settled', () => {
        // 3 paise between two: shares are 2 and 1, so b owes a exactly one paisa
        const result = computeSettlement([member('a'), member('b')], [spend('a', 0.03)])
        expect(result.settlements).toEqual([{ from: 'b', fromName: 'B', to: 'a', toName: 'A', amount: '0.01' }])
    })

    test('no accepted members gives an empty result', () => {
        expect(computeSettlement([member('a', 'pending')], [spend('a', 5)]).settlements).toEqual([])
    })
})

describe('calculateSettlement', () => {
    test('reads the creator from the event, so the spare paisa goes to them for every caller', async () => {
        jest.spyOn(splitMemberModel, 'findByEventId').mockResolvedValue([member('a'), member('b'), member('c')])
        jest.spyOn(splitTransactionModel, 'findByEventId').mockResolvedValue([spend('a', 100)])
        const find = jest.spyOn(splitEventModel, 'findById').mockResolvedValue({ publicId: 'e1', created_by: 'c' })

        const result = await splitSettlementService.calculateSettlement('e1')

        expect(find).toHaveBeenCalledWith('e1', pool)
        expect(result.memberBalances.map((m) => m.share)).toEqual([33.33, 33.33, 33.34])
    })
})

describe('completing an event', () => {
    let connection
    beforeEach(() => {
        connection = connect()
        jest.spyOn(splitMemberModel, 'findByEventId').mockResolvedValue([member('a'), member('b')])
        jest.spyOn(splitTransactionModel, 'findByEventId').mockResolvedValue([spend('a', 100)])
        jest.spyOn(splitEventModel, 'findById').mockResolvedValue({ publicId: 'e1', created_by: 'a', admin: 'a', status: 'active' })
        jest.spyOn(userModel, 'findByPublicId').mockImplementation(async (id) => ({ id: id === 'a' ? 1 : 2, publicId: id, firstName: id, lastName: '', email: `${id}@x.com` }))
        jest.spyOn(partyModel, 'create').mockResolvedValue({})
    })

    test('writes both sides of the debt once and commits', async () => {
        const complete = jest.spyOn(splitEventModel, 'complete').mockResolvedValue(true)

        expect(await splitSettlementService.completeEventOnce('e1', 'a')).toBe(true)

        expect(complete).toHaveBeenCalledWith('e1', 'a', connection)
        expect(partyModel.create).toHaveBeenCalledTimes(2)
        expect(partyModel.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 2, netDebt: -50 }), connection)
        expect(partyModel.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 1, netDebt: 50 }), connection)
        expect(connection.commit).toHaveBeenCalled()
    })

    test('the first statement locks the members before anything is read', async () => {
        jest.spyOn(splitEventModel, 'complete').mockResolvedValue(true)

        await splitSettlementService.completeEventOnce('e1', 'a')

        // a plain read first would fix the snapshot and could miss a spend that commits while we wait
        const [sql, params] = connection.query.mock.calls[0]
        expect(sql).toMatch(/FOR UPDATE/)
        expect(sql).toMatch(/split_members/)
        expect(params).toEqual(['e1'])
        expect(connection.query.mock.invocationCallOrder[0]).toBeLessThan(splitMemberModel.findByEventId.mock.invocationCallOrder[0])
    })

    test('an event that is no longer active writes no debt', async () => {
        jest.spyOn(splitEventModel, 'complete').mockResolvedValue(false)

        expect(await splitSettlementService.completeEventOnce('e1', 'a')).toBe(false)

        expect(partyModel.create).not.toHaveBeenCalled()
        expect(connection.query).not.toHaveBeenCalledWith(expect.stringContaining('UPDATE parties'), expect.anything())
    })

    test('a failure part way rolls the status change back too', async () => {
        jest.spyOn(splitEventModel, 'complete').mockResolvedValue(true)
        partyModel.create.mockRejectedValueOnce(new Error('db down'))

        await expect(splitSettlementService.completeEventOnce('e1', 'a')).rejects.toThrow('db down')

        expect(connection.rollback).toHaveBeenCalled()
        expect(connection.commit).not.toHaveBeenCalled()
    })

    test('a second completion by the controller is refused with no debt written', async () => {
        jest.spyOn(splitEventModel, 'findById').mockResolvedValue({ publicId: 'e1', admin: 'a', status: 'completed' })
        jest.spyOn(splitEventModel, 'complete').mockResolvedValue(false)
        const res = response()

        await updateEventStatus({ params: { id: 'e1' }, body: { status: 'completed' }, authenticatedUser: { publicId: 'a' } }, res, jest.fn())

        expect(res.status).toHaveBeenCalledWith(400)
        expect(partyModel.create).not.toHaveBeenCalled()
    })
})

describe('event status and invites', () => {
    test('a completed event cannot be reopened', async () => {
        const res = response()
        const complete = jest.spyOn(splitSettlementService, 'completeEventOnce')

        await updateEventStatus({ params: { id: 'e1' }, body: { status: 'active' }, authenticatedUser: { publicId: 'a' } }, res, jest.fn())

        expect(res.status).toHaveBeenCalledWith(400)
        expect(complete).not.toHaveBeenCalled()
    })

    test('an accept that lands as the event completes is refused by the database', async () => {
        jest.spyOn(splitEventModel, 'findById').mockResolvedValue({ publicId: 'e1', status: 'active' })
        jest.spyOn(splitMemberModel, 'findByUserIdAndEventId').mockResolvedValue({ id: 5, status: 'pending' })
        jest.spyOn(splitMemberModel, 'answerInvite').mockResolvedValue(false)
        const res = response()

        await acceptInvite({ params: { id: 'e1' }, authenticatedUser: { publicId: 'b' } }, res, jest.fn())

        expect(res.status).toHaveBeenCalledWith(400)
    })

    test('an invite to a completed event cannot be accepted', async () => {
        jest.spyOn(splitEventModel, 'findById').mockResolvedValue({ publicId: 'e1', status: 'completed' })
        jest.spyOn(splitMemberModel, 'findByUserIdAndEventId').mockResolvedValue({ id: 5, status: 'pending' })
        const update = jest.spyOn(splitMemberModel, 'answerInvite').mockResolvedValue(true)
        const res = response()

        await acceptInvite({ params: { id: 'e1' }, authenticatedUser: { publicId: 'b' } }, res, jest.fn())

        expect(res.status).toHaveBeenCalledWith(400)
        expect(update).not.toHaveBeenCalled()
    })
})

describe('adding a spend', () => {
    const request = () => ({
        params: { id: 'e1' },
        body: { amount: 40, description: 'Dinner', accountId: '6f1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6c', date: '2026-01-01' },
        authenticatedUser: { publicId: 'a', id: 7 }
    })

    beforeEach(() => {
        jest.spyOn(splitEventModel, 'findById').mockResolvedValue({ publicId: 'e1', name: 'Trip', admin: 'a', status: 'active' })
        jest.spyOn(splitMemberModel, 'findByUserIdAndEventId').mockResolvedValue({ id: 1, status: 'accepted' })
        jest.spyOn(splitEventModel, 'lockStatus').mockResolvedValue('active')
    })

    test('the expense and its link are written on one connection and committed', async () => {
        const connection = connect()
        const create = jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({ transaction: { publicId: 't1' } })
        const link = jest.spyOn(splitTransactionModel, 'create').mockResolvedValue({})
        const res = response()

        await addSpend(request(), res, jest.fn())

        expect(create).toHaveBeenCalledWith(expect.objectContaining({ userId: 7, amount: 40 }), connection)
        expect(link).toHaveBeenCalledWith({ event_id: 'e1', transaction_id: 't1', paid_by: 'a' }, connection)
        expect(connection.commit).toHaveBeenCalled()
        expect(res.status).toHaveBeenCalledWith(201)
    })

    test('if the link cannot be saved the money is not taken from the account', async () => {
        const connection = connect()
        jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({ transaction: { publicId: 't1' } })
        jest.spyOn(splitTransactionModel, 'create').mockRejectedValue(new Error('link failed'))
        const next = jest.fn()

        await addSpend(request(), response(), next)

        expect(connection.rollback).toHaveBeenCalled()
        expect(connection.commit).not.toHaveBeenCalled()
        expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: 'link failed' }))
    })

    test('a refusal the user should read, such as an investment account, comes back as a 400 with its message', async () => {
        const connection = connect()
        const refusal = Object.assign(new Error('Fund is an investment account. Move the money to a bank account first, then pay from there.'), { clientStatus: 400 })
        jest.spyOn(databaseService, 'createTransaction').mockRejectedValue(refusal)
        const res = response()
        const next = jest.fn()

        await addSpend(request(), res, next)

        expect(connection.rollback).toHaveBeenCalled()
        expect(res.status).toHaveBeenCalledWith(400)
        expect(res.json).toHaveBeenCalledWith({ status: 'fail', message: refusal.message })
        expect(next).not.toHaveBeenCalled()
    })

    test('an event completed while the spend was in flight takes no money', async () => {
        const connection = connect()
        splitEventModel.lockStatus.mockResolvedValue('completed')
        const create = jest.spyOn(databaseService, 'createTransaction')
        const res = response()

        await addSpend(request(), res, jest.fn())

        expect(create).not.toHaveBeenCalled()
        expect(connection.rollback).toHaveBeenCalled()
        expect(res.status).toHaveBeenCalledWith(400)
    })
})

describe('Listing events', () => {
    const event = (publicId, status, my_status = 'accepted') => ({ publicId, name: publicId, status, my_status, admin_name: 'Riya', member_count: 3, pending_count: 1 })
    const run = async (events, byEvent) => {
        jest.spyOn(splitEventModel, 'findByUserId').mockResolvedValue(events)
        jest.spyOn(splitMemberModel, 'findByEventId').mockImplementation(async (id) => byEvent[id].members)
        jest.spyOn(splitTransactionModel, 'findByEventId').mockImplementation(async (id) => byEvent[id].spends)
        jest.spyOn(splitEventModel, 'findById').mockImplementation(async (id) => ({ publicId: id, created_by: byEvent[id].owner || 'a' }))
        const res = response()
        await listEvents({ authenticatedUser: { publicId: 'a' } }, res, jest.fn())
        return res.json.mock.calls[0][0]
    }

    test('balance matches the detail page to the paisa, and open events are summed', async () => {
        const members = [member('a'), member('b'), member('c')]
        // the creator is 'c', so the spare paisa is c's and a is owed 66.67, not 66.66
        const body = await run([event('goa', 'active')], { goa: { members, spends: [spend('a', 100)], owner: 'c' } })

        const detail = computeSettlement(members, [spend('a', 100)], 'c').memberBalances.find((m) => m.userId === 'a')
        expect(body.data[0]).toMatchObject({ my_status: 'accepted', total_spent: 100, my_balance: detail.balance, admin_name: 'Riya', member_count: 3, pending_count: 1 })
        expect(body.summary).toEqual({ owed_to_me: 66.67, i_owe: 0, open_events: 1 })
    })

    test('completed events and pending invites stay out of the summary', async () => {
        const members = [member('a'), member('b')]
        const body = await run([event('done', 'completed'), event('invite', 'active', 'pending'), event('flat', 'active')], {
            done: { members, spends: [spend('a', 100)] },
            invite: { members, spends: [] },
            flat: { members, spends: [spend('b', 40)] }
        })

        expect(body.data.find((e) => e.publicId === 'invite')).toMatchObject({ my_balance: null, total_spent: null })
        expect(body.summary).toEqual({ owed_to_me: 0, i_owe: 20, open_events: 1 })
    })

    test('no events gives zero totals', async () => {
        const body = await run([], {})
        expect(body).toEqual({ status: 'success', data: [], summary: { owed_to_me: 0, i_owe: 0, open_events: 0 } })
    })
})
