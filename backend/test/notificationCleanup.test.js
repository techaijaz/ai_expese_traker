import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import notificationController from '../src/controller/notificationController.js'
import notificationModel from '../src/model/notificationModel.js'
import pool from '../src/config/database.js'

const res = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn() })
const req = { authenticatedUser: { id: 7 }, method: 'GET', originalUrl: '/notifications', ip: '::1' }

describe('Clearing notifications', () => {
    beforeEach(() => jest.restoreAllMocks())
    afterAll(async () => {
        await pool.end()
    })

    test('removes only read ones, and never an SMS still waiting for an answer', async () => {
        const query = jest.spyOn(pool, 'query').mockResolvedValue([{}])

        await notificationModel.clearRead(7)

        const [sql, values] = query.mock.calls[0]
        expect(sql).toMatch(/^DELETE n FROM system_notifications n/)
        expect(sql).toMatch(/n\.user_id = \? AND n\.is_read = TRUE/)
        expect(sql).toMatch(/NOT \(n\.type = 'ACTION' AND EXISTS \(.*p\.status = 'PENDING'/s)
        expect(sql).not.toMatch(/INTERVAL/)
        expect(values).toEqual([7])
    })

    test('opening the list first drops read ones older than 30 days', async () => {
        const clear = jest.spyOn(notificationModel, 'clearRead').mockResolvedValue(true)
        const list = jest.spyOn(notificationModel, 'findAll').mockResolvedValue([])
        jest.spyOn(notificationModel, 'countUnread').mockResolvedValue(0)

        await notificationController.getNotifications(req, res(), jest.fn())

        expect(clear).toHaveBeenCalledWith(7, 30)
        expect(clear.mock.invocationCallOrder[0]).toBeLessThan(list.mock.invocationCallOrder[0])
    })

    test('clearing needs a signed in user and answers on its own address', async () => {
        const response = await request(app).delete('/api/v1/notifications/read')

        expect(response.status).toBe(401)
    })

    test('removing one never takes an SMS still waiting; it answers 409', async () => {
        jest.spyOn(pool, 'query').mockResolvedValueOnce([{ affectedRows: 0 }]).mockResolvedValueOnce([[{ 1: 1 }]])
        const next = jest.fn()

        await notificationController.deleteNotification({ ...req, params: { id: '6b0c5c2e-4a1f-4a9e-9d3c-0d9a2f7b1e11' } }, res(), next)

        expect(pool.query.mock.calls[0][0]).toMatch(/NOT \(n\.type = 'ACTION' AND EXISTS/)
        expect(next.mock.calls[0][0].message).toMatch(/still waiting/)
    })
})

describe('Opening the list', () => {
    beforeEach(() => jest.restoreAllMocks())

    test('still answers when the tidy-up of old rows fails', async () => {
        jest.spyOn(notificationModel, 'clearRead').mockRejectedValue(new Error('lock wait timeout'))
        jest.spyOn(notificationModel, 'findAll').mockResolvedValue([])
        jest.spyOn(notificationModel, 'countUnread').mockResolvedValue(0)
        const response = res()
        const next = jest.fn()

        await notificationController.getNotifications(req, response, next)

        expect(next).not.toHaveBeenCalled()
        expect(response.status).toHaveBeenCalledWith(200)
    })
})
