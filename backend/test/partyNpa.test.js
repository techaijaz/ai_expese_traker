import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import partyModel from '../src/model/partyModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const call = (method, path, body) => request(app)[method](`/api/v1${path}`).set('Cookie', ['accessToken=t']).send(body)

beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
})

afterAll(async () => {
    jest.restoreAllMocks()
    await pool.end()
})

describe('Reopening a closed person', () => {
    test('is saved, and the answer still carries their balance so the list does not show them settled', async () => {
        const update = jest.spyOn(partyModel, 'update').mockResolvedValue({})
        jest.spyOn(partyModel, 'findById').mockResolvedValue({ publicId: ID, name: 'Iktidar', relation: 'FRIEND', netDebt: '17010.01', isNpa: false })

        const res = await call('patch', `/parties/${ID}`, { isNpa: false })

        expect(res.statusCode).toBe(200)
        expect(update.mock.calls[0][2]).toEqual({ isNpa: false })
        expect(res.body.data).toMatchObject({ netDebt: '17010.01', isNpa: false })
    })

    test('says not found for a person who is not there', async () => {
        jest.spyOn(partyModel, 'update').mockResolvedValue({})
        jest.spyOn(partyModel, 'findById').mockResolvedValue(null)

        const res = await call('patch', `/parties/${ID}`, { isNpa: false })

        expect(res.statusCode).toBe(404)
    })

    test('only false is accepted; closing goes through the close route', async () => {
        const update = jest.spyOn(partyModel, 'update')
        expect((await call('patch', `/parties/${ID}`, { isNpa: 'maybe' })).statusCode).toBe(422)
        expect((await call('patch', `/parties/${ID}`, { isNpa: true })).statusCode).toBe(422)
        expect(update).not.toHaveBeenCalled()
    })

    test('the list shows isNpa as true or false, not 0 and 1', async () => {
        jest.spyOn(pool, 'query').mockResolvedValue([[{ publicId: ID, name: 'Iktidar', netDebt: '5.00', isNpa: 1 }, { publicId: 'b', name: 'Ali', netDebt: '0.00', isNpa: 0 }]])
        const res = await call('get', '/parties')
        expect(res.body.data.map((p) => p.isNpa)).toEqual([true, false])
    })
})
