import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'
import accountModel from '../src/model/accountModel.js'
import smsModel from '../src/model/smsModel.js'
import notificationModel from '../src/model/notificationModel.js'

const user = { id: 7, publicId: 'u-1', email: 'test@example.com', role: 'user' }
const conn = { tag: 'the transaction connection' }
const text = 'Rs.640.00 spent on your HDFC Credit Card XX1234 at Swiggy on 11-Dec-26'
const card = { publicId: 'a-card', name: 'HDFC Card', type: 'CREDIT_CARD', accountNumber: '1234', balance: '0', isActive: 1 }
const sms = { publicId: 's-1', sender: 'VM-HDFCBK', smsContent: text, parsedAmount: '640.00', parsedType: 'expense', merchant: 'Swiggy', status: 'PENDING', createdAt: new Date('2026-12-11T08:41:00Z'), receivedAt: null }

beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
    jest.spyOn(databaseService, 'getSettingsByUserId').mockResolvedValue({})
    jest.spyOn(databaseService, 'inUserTransaction').mockImplementation(async (userId, callback) => callback(conn))
})
afterAll(async () => {
    jest.restoreAllMocks()
    await pool.end()
})

describe('Approving an SMS is one transaction', () => {
    let claim, book
    beforeEach(() => {
        jest.spyOn(smsModel, 'findById').mockResolvedValue(sms)
        jest.spyOn(accountModel, 'findByUserId').mockResolvedValue([card])
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue({ id: 42 })
        claim = jest.spyOn(smsModel, 'claim').mockResolvedValue(true)
        book = jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({})
    })
    const approve = () => request(app).post('/api/v1/sms/s-1/approve').set('Cookie', ['accessToken=t']).send({})

    test('the claim and the entry share one connection, so a failed entry takes the claim back with it', async () => {
        const res = await approve()
        expect(res.status).toBe(200)
        expect(databaseService.inUserTransaction).toHaveBeenCalledWith(user.id, expect.any(Function))
        expect(claim).toHaveBeenCalledWith('s-1', user.id, 'APPROVED', conn)
        expect(book).toHaveBeenCalledWith(expect.objectContaining({ accountId: 42, amount: '640.00' }), conn)
    })

    test('a lost claim books nothing and says the SMS is settled', async () => {
        claim.mockResolvedValue(false)
        const res = await approve()
        expect(res.status).toBe(400)
        expect(res.body.message).toMatch(/already settled/)
        expect(book).not.toHaveBeenCalled()
    })

    test('an entry the account cannot afford is a 400 with the reason', async () => {
        book.mockRejectedValue(new Error('Insufficient funds in HDFC Card'))
        const res = await approve()
        expect(res.status).toBe(400)
        expect(res.body.message).toMatch(/Insufficient/)
    })

    test('the entry is dated when the SMS arrived on the phone, when the phone said so', async () => {
        const arrived = new Date('2026-12-10T21:00:00Z')
        smsModel.findById.mockResolvedValue({ ...sms, receivedAt: arrived })
        await approve()
        expect(book).toHaveBeenCalledWith(expect.objectContaining({ date: arrived }), conn)
    })

    test('and by the time the server saved it when the phone did not say', async () => {
        await approve()
        expect(book).toHaveBeenCalledWith(expect.objectContaining({ date: sms.createdAt }), conn)
    })
})

describe('A new SMS is saved with its notification or not at all', () => {
    let duplicate, create, notify
    beforeEach(() => {
        duplicate = jest.spyOn(smsModel, 'hasRecentDuplicate').mockResolvedValue(false)
        create = jest.spyOn(smsModel, 'create').mockResolvedValue({ publicId: 's-9' })
        notify = jest.spyOn(notificationModel, 'create').mockResolvedValue({})
    })
    const send = (extra = {}) => request(app).post('/api/v1/sms/webhook').set('Cookie', ['accessToken=t']).send({ sender: 'VM-HDFCBK', smsContent: text, ...extra })

    test('the duplicate check, the SMS and the notification all use the one transaction connection', async () => {
        const res = await send()
        expect(res.status).toBe(201)
        expect(duplicate).toHaveBeenCalledWith(user.id, text, null, conn)
        expect(create).toHaveBeenCalledWith(expect.objectContaining({ userId: user.id }), conn)
        expect(notify).toHaveBeenCalledWith(expect.objectContaining({ type: 'ACTION' }), conn)
    })

    test('a notification that cannot be saved fails the request, so the phone tries again', async () => {
        notify.mockRejectedValue(new Error('deadlock'))
        expect((await send()).status).toBe(500)
    })

    test('a known SMS is ignored without a second row', async () => {
        duplicate.mockResolvedValue(true)
        const res = await send()
        expect(res.status).toBe(200)
        expect(create).not.toHaveBeenCalled()
    })

    describe('when the phone says when the SMS arrived', () => {
        const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000)
        test('a sensible time is kept, to the second (the column holds no fractions, so a repeat must still match)', async () => {
            const sent = hoursAgo(3)
            sent.setMilliseconds(789)
            const when = new Date(Math.floor(sent.getTime() / 1000) * 1000)
            await send({ receivedAt: sent.getTime() })
            expect(create).toHaveBeenCalledWith(expect.objectContaining({ receivedAt: when }), conn)
            expect(duplicate).toHaveBeenCalledWith(user.id, text, when, conn)
        })

        test.each([
            ['in the future', () => new Date(Date.now() + 3600 * 1000).toISOString()],
            ['over a week old', () => hoursAgo(24 * 8).toISOString()],
            ['not a date', () => 'yesterday-ish'],
        ])('a time %s is replaced by the server time and the SMS is still taken', async (label, make) => {
            const res = await send({ receivedAt: make() })
            expect(res.status).toBe(201)
            expect(create).toHaveBeenCalledWith(expect.objectContaining({ receivedAt: null }), conn)
        })
    })
})

describe('A repeat of an SMS', () => {
    test('with the time the phone gave, only the same time is a repeat: the two-minute window is for old apps', async () => {
        const query = jest.spyOn(pool, 'query').mockResolvedValue([[]])
        await smsModel.hasRecentDuplicate(7, 'text', new Date('2026-12-11T08:41:00Z'))
        const [sql] = query.mock.calls[0]
        expect(sql).toMatch(/\? IS NOT NULL AND received_at = \?/)
        expect(sql).toMatch(/\? IS NULL AND created_at > NOW\(\) - INTERVAL 2 MINUTE/)
    })
})
