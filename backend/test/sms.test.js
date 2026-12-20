import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'
import accountModel from '../src/model/accountModel.js'
import categoryModel from '../src/model/categoryModel.js'
import smsModel from '../src/model/smsModel.js'
import notificationModel from '../src/model/notificationModel.js'

const user = { id: 7, publicId: 'u-1', email: 'test@example.com', role: 'user' }
const sms = {
    publicId: 's-1',
    sender: 'VA-SBICRD-S',
    smsContent: 'Rs.4,956.00 has been debited to your SBI Credit Card XX1234 at merchant site. Merchant: RAZFacebookIndia SiHub ID: x',
    parsedAmount: '4956.00',
    parsedType: 'expense',
    merchant: 'merchant site',
    status: 'PENDING',
    createdAt: new Date('2026-12-11T08:41:00Z')
}
const card = { publicId: 'a-card', name: 'SBI Card', type: 'CREDIT_CARD', accountNumber: '1234', balance: '-12000.00' }

describe('SMS settlement', () => {
    let create, setStatus, claim

    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(smsModel, 'findById').mockResolvedValue(sms)
        jest.spyOn(accountModel, 'findByUserId').mockResolvedValue([card])
        jest.spyOn(accountModel, 'findByPublicIdInternal').mockResolvedValue({ id: 42 })
        jest.spyOn(categoryModel, 'findByPublicIdInternal').mockResolvedValue({ id: 5 })
        claim = jest.spyOn(smsModel, 'claim').mockResolvedValue(true)
        setStatus = jest.spyOn(smsModel, 'updateStatus').mockResolvedValue(true)
        create = jest.spyOn(databaseService, 'createTransaction').mockResolvedValue({})
    })

    afterAll(async () => {
        jest.restoreAllMocks()
        await pool.end()
    })

    const post = (action, body = {}) => request(app).post(`/api/v1/sms/s-1/${action}`).set('Cookie', ['accessToken=t']).send(body)

    test('books to the account matched by the card digits, whatever account the browser sends', async () => {
        const res = await post('approve', { accountId: 'a-other', categoryId: 'c-1' })

        expect(res.status).toBe(200)
        expect(accountModel.findByPublicIdInternal).toHaveBeenCalledWith('a-card', user.id)
        expect(create).toHaveBeenCalledWith(
            expect.objectContaining({ accountId: 42, categoryId: 5, title: 'RAZFacebookIndia', date: sms.createdAt, type: 'expense' })
        )
    })

    test('books nothing when no account has those digits', async () => {
        accountModel.findByUserId.mockResolvedValue([{ ...card, accountNumber: '0000' }])

        const res = await post('approve')

        expect(res.status).toBe(400)
        expect(res.body.message).toBe('No account ending 1234')
        expect(create).not.toHaveBeenCalled()
    })

    test('books nothing into an inactive account', async () => {
        accountModel.findByUserId.mockResolvedValue([{ ...card, isActive: 0 }])

        const res = await post('approve')

        expect(res.status).toBe(400)
        expect(res.body.message).toBe('SBI Card is inactive')
        expect(create).not.toHaveBeenCalled()
    })

    test('books an SMS only once', async () => {
        claim.mockResolvedValue(false)

        const res = await post('approve')

        expect(res.status).toBe(400)
        expect(create).not.toHaveBeenCalled()
    })

    test('says why when the balance is short, and leaves the SMS pending', async () => {
        create.mockRejectedValue(new Error('Insufficient balance'))

        const res = await post('approve')

        expect(res.status).toBe(400)
        expect(res.body.message).toBe('Insufficient balance')
        expect(setStatus).toHaveBeenCalledWith('s-1', user.id, 'PENDING')
    })

    test('does not ignore an SMS that was already added', async () => {
        claim.mockResolvedValue(false)

        const res = await post('reject')

        expect(res.status).toBe(400)
    })

    test('notifications carry the live state of their SMS', async () => {
        jest.spyOn(notificationModel, 'findAll').mockResolvedValue([
            { publicId: 'n-1', type: 'ACTION', message: JSON.stringify({ pendingSmsId: 's-1' }) },
            { publicId: 'n-2', type: 'INFO', message: 'hello' }
        ])
        jest.spyOn(notificationModel, 'countUnread').mockResolvedValue(1)
        jest.spyOn(smsModel, 'findByPublicIds').mockResolvedValue([sms])

        const res = await request(app).get('/api/v1/notifications').set('Cookie', ['accessToken=t'])

        const [action, info] = res.body.data.notifications
        expect(action.sms).toMatchObject({
            pendingSmsId: 's-1',
            status: 'PENDING',
            amount: 4956,
            merchant: 'RAZFacebookIndia',
            bank: 'SBI',
            last4: '1234',
            isCreditCard: true,
            account: { name: 'SBI Card', type: 'CREDIT_CARD', balance: -12000 }
        })
        expect(info.sms).toBeUndefined()
    })
})

describe('SMS webhook', () => {
    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'getSettingsByUserId').mockResolvedValue({})
    })

    const send = () => request(app).post('/api/v1/sms/webhook').set('Cookie', ['accessToken=t']).send({ sender: sms.sender, smsContent: sms.smsContent })

    test('records one notification per SMS', async () => {
        jest.spyOn(smsModel, 'hasRecentDuplicate').mockResolvedValue(false)
        const created = jest.spyOn(smsModel, 'create').mockResolvedValue({ publicId: 's-9' })
        const notify = jest.spyOn(notificationModel, 'create').mockResolvedValue({})

        const res = await send()

        expect(res.status).toBe(201)
        expect(created).toHaveBeenCalledTimes(1)
        expect(notify).toHaveBeenCalledWith(expect.objectContaining({ userId: user.id, type: 'ACTION' }))
    })

    test('the same SMS sent again while the first still waits adds nothing', async () => {
        jest.spyOn(smsModel, 'hasRecentDuplicate').mockResolvedValue(true)
        const created = jest.spyOn(smsModel, 'create')
        const notify = jest.spyOn(notificationModel, 'create')

        const res = await send()

        expect(res.status).toBe(200)
        expect(created).not.toHaveBeenCalled()
        expect(notify).not.toHaveBeenCalled()
    })
})
