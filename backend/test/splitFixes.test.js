import { jest, describe, test, expect, afterEach } from '@jest/globals'
import pool from '../src/config/database.js'
import databaseService from '../src/service/databaseService.js'
import splitEventModel from '../src/model/splitEventModel.js'
import splitMemberModel from '../src/model/splitMemberModel.js'
import splitTransactionModel from '../src/model/splitTransactionModel.js'
import splitSettlementService from '../src/service/splitSettlementService.js'
import transactionModel from '../src/model/transactionModel.js'
import loanScheduleModel from '../src/model/loanScheduleModel.js'
import formalLoanModel from '../src/model/formalLoanModel.js'
import { addSpend, createEvent, getEventDetails, getSettlement, inviteMember } from '../src/controller/splitEventController.js'

const ACCOUNT = '6f1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6c'
const EVENT = '7a1c2b1e-9a3d-4c1e-8f20-1d2e3f4a5b6d'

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
const sent = (res) => res.json.mock.calls[0][0]

afterEach(() => jest.restoreAllMocks())

const event = { publicId: EVENT, name: 'Goa trip', created_by: 'admin', admin: 'admin', status: 'active' }
const rows = [
    { id: 11, event_id: EVENT, user_id: 'admin', invite_email: null, invite_mobile: null, status: 'accepted', user_name: 'Riya Shah' },
    { id: 12, event_id: EVENT, user_id: 'sam', invite_email: 'sam@example.com', invite_mobile: null, status: 'accepted', user_name: 'Sam Roy' },
    { id: 13, event_id: EVENT, user_id: 'new', invite_email: 'new@example.com', invite_mobile: null, status: 'pending', user_name: 'Nina Rao' },
    { id: 14, event_id: EVENT, user_id: 'gone', invite_email: 'gone@example.com', invite_mobile: null, status: 'rejected', user_name: 'Gopal Rai' }
]
const spends = [{ split_tx_id: 's1', event_id: EVENT, transaction_id: 't1', paid_by: 'sam', amount: 900, description: 'Hotel', date: '2026-12-01', categoryIcon: 'Hotel' }]
const summary = { settlements: [], perMemberShare: 450, totalSpent: 900, memberBalances: [] }

const open = (viewer) => {
    jest.spyOn(splitEventModel, 'findById').mockResolvedValue(event)
    jest.spyOn(splitMemberModel, 'findByEventId').mockResolvedValue(rows)
    const list = jest.spyOn(splitTransactionModel, 'findByEventId').mockResolvedValue(spends)
    const calc = jest.spyOn(splitSettlementService, 'calculateSettlement').mockResolvedValue(summary)
    return { req: { params: { id: EVENT }, authenticatedUser: { publicId: viewer, id: 1 } }, res: response(), list, calc }
}

describe('who may read an event', () => {
    test('an accepted member sees everything, with no row ids', async () => {
        const { req, res } = open('sam')
        await getEventDetails(req, res, jest.fn())
        const { data } = sent(res)
        expect(data.transactions).toHaveLength(1)
        expect(data.settlementSummary.totalSpent).toBe(900)
        expect(JSON.stringify(data)).not.toMatch(/"id":/)
    })

    test('only the admin sees the invited emails', async () => {
        const member = open('sam')
        await getEventDetails(member.req, member.res, jest.fn())
        expect(JSON.stringify(sent(member.res))).not.toContain('@example.com')
        const admin = open('admin')
        await getEventDetails(admin.req, admin.res, jest.fn())
        expect(JSON.stringify(sent(admin.res))).toContain('sam@example.com')
    })

    test('an invited person who has not answered sees the event name and their own invite only', async () => {
        const { req, res, list, calc } = open('new')
        await getEventDetails(req, res, jest.fn())
        const { data } = sent(res)
        expect(res.status).toHaveBeenCalledWith(200)
        expect(data.event.name).toBe('Goa trip')
        expect(data.members.map((m) => m.user_id)).toEqual(['new'])
        expect(data.transactions).toEqual([])
        expect(data.settlementSummary).toBeNull()
        expect(list).not.toHaveBeenCalled()
        expect(calc).not.toHaveBeenCalled()
    })

    test('someone who declined, and a stranger, get a 403', async () => {
        for (const viewer of ['gone', 'stranger']) {
            const { req, res } = open(viewer)
            await getEventDetails(req, res, jest.fn())
            expect(res.status).toHaveBeenCalledWith(403)
        }
    })

    test('the settlement is for accepted members only', async () => {
        const pending = open('new')
        await getSettlement(pending.req, pending.res, jest.fn())
        expect(pending.res.status).toHaveBeenCalledWith(403)
        expect(pending.calc).not.toHaveBeenCalled()
        const member = open('sam')
        await getSettlement(member.req, member.res, jest.fn())
        expect(member.res.status).toHaveBeenCalledWith(200)
    })
})

describe('creating an event', () => {
    const request = (name) => ({ body: { name }, authenticatedUser: { publicId: 'admin', id: 1 } })

    test('a name longer than the column is refused', async () => {
        const res = response()
        await createEvent(request('x'.repeat(256)), res, jest.fn())
        expect(res.status).toHaveBeenCalledWith(422)
    })

    test('the event and its admin row are saved together, or not at all', async () => {
        const connection = connect()
        jest.spyOn(splitEventModel, 'create').mockResolvedValue({ publicId: EVENT })
        jest.spyOn(splitMemberModel, 'addMember').mockRejectedValue(new Error('member failed'))
        const next = jest.fn()
        await createEvent(request('Goa trip'), response(), next)
        expect(splitEventModel.create).toHaveBeenCalledWith(expect.any(Object), connection)
        expect(connection.rollback).toHaveBeenCalled()
        expect(connection.commit).not.toHaveBeenCalled()
        expect(next).toHaveBeenCalled()
    })
})

describe('inviting', () => {
    test('a malformed email is refused before anything is looked up', async () => {
        jest.spyOn(splitEventModel, 'findById').mockResolvedValue(event)
        const res = response()
        await inviteMember({ params: { id: EVENT }, body: { email: 'not an email' }, authenticatedUser: { publicId: 'admin', id: 1 } }, res, jest.fn())
        expect(res.status).toHaveBeenCalledWith(422)
    })
})

describe('adding a spend: what the server accepts and what it sends back', () => {
    const body = (over = {}) => ({ amount: 40, description: 'Dinner', accountId: ACCOUNT, date: '2026-12-01', ...over })
    const request = (over) => ({ params: { id: EVENT }, body: body(over), authenticatedUser: { publicId: 'sam', id: 7 } })

    const ready = () => {
        jest.spyOn(splitEventModel, 'findById').mockResolvedValue(event)
        jest.spyOn(splitMemberModel, 'findByUserIdAndEventId').mockResolvedValue({ id: 12, status: 'accepted' })
        jest.spyOn(splitEventModel, 'lockStatus').mockResolvedValue('active')
        connect()
        jest.spyOn(splitTransactionModel, 'create').mockResolvedValue({})
        return jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({
            transaction: { id: 9, publicId: 't1', userId: 7, accountId: 3, categoryId: 4, partyId: null, title: 'Dinner', amount: 40, type: 'expense', date: '2026-12-01', notes: 'Bill Split: Goa trip' }
        })
    }

    test.each([
        ['more than the money columns hold', { amount: 1e13 }],
        ['less than a paisa', { amount: 0 }],
        ['an account that is not an id', { accountId: 'acc' }],
        ['no description', { description: '   ' }]
    ])('%s is refused with a 422 and no money moves', async (_, over) => {
        const create = ready()
        const res = response()
        await addSpend(request(over), res, jest.fn())
        expect(res.status).toHaveBeenCalledWith(422)
        expect(create).not.toHaveBeenCalled()
    })

    test('an amount with more than two decimals is rounded to the paisa before it is stored, so the account and the settlement agree', async () => {
        const create = ready()
        await addSpend(request({ amount: 2.567 }), response(), jest.fn())
        expect(create.mock.calls[0][0].amount).toBe(2.57)
    })

    test('a PWA that still sends only the day, and a full moment, are both accepted', async () => {
        ready()
        for (const date of ['2026-12-01', '2026-12-01T10:30:00.000Z']) {
            const res = response()
            await addSpend(request({ date }), res, jest.fn())
            expect(res.status).toHaveBeenCalledWith(201)
        }
    })

    test('no date means now, not the UTC day', async () => {
        const create = ready()
        await addSpend(request({ date: undefined }), response(), jest.fn())
        expect(create.mock.calls[0][0].date).toBeInstanceOf(Date)
    })

    test('the answer has public fields only, never a row id', async () => {
        ready()
        const res = response()
        await addSpend(request(), res, jest.fn())
        const { data } = sent(res)
        expect(data).toEqual({ publicId: 't1', title: 'Dinner', amount: 40, type: 'expense', date: '2026-12-01', notes: 'Bill Split: Goa trip' })
    })
})

describe('an event spend is changed only through the event', () => {
    const linked = () => {
        jest.spyOn(splitTransactionModel, 'findEventOfTransaction').mockResolvedValue({ event_id: EVENT, name: 'Goa trip' })
        jest.spyOn(transactionModel, 'findByIdInternal').mockResolvedValue({ id: 5, publicId: 't1', amount: 900, type: 'expense', accountId: 3 })
        jest.spyOn(loanScheduleModel, 'findByTransactionIdInternal').mockResolvedValue(null)
        jest.spyOn(formalLoanModel, 'isPrepayment').mockResolvedValue(false)
    }

    test('editing it from Transactions is refused and names the event', async () => {
        linked()
        const connection = connect()
        await expect(databaseService.updateTransaction(5, 1, { amount: 1 }, connection, { userEdit: true })).rejects.toMatchObject({ clientStatus: 409, message: expect.stringContaining('Goa trip') })
    })

    test('deleting it from Transactions is refused and names the event', async () => {
        linked()
        connect()
        await expect(databaseService.deleteTransaction(5, 1)).rejects.toMatchObject({ clientStatus: 409, message: expect.stringContaining('Goa trip') })
    })
})

describe('the event list of spends', () => {
    test('reads the category name and icon, because the category id belongs to one person', async () => {
        const query = jest.fn().mockResolvedValue([[]])
        await splitTransactionModel.findByEventId(EVENT, { query })
        const sql = query.mock.calls[0][0]
        expect(sql).toMatch(/JOIN categories|categories c/i)
        expect(sql).toMatch(/categoryIcon/)
        expect(sql).not.toMatch(/t\.date, t\.categoryId/) // the raw id is not sent
    })
})
