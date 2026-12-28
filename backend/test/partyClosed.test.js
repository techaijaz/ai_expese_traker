import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import partyModel from '../src/model/partyModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'
import { partyBuckets, closedName, reopenedName } from '../src/util/partyClosed.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const call = (method, path, body) => request(app)[method](`/api/v1${path}`).set('Cookie', ['accessToken=t']).send(body)
const today = () => new Date().toISOString().slice(0, 10)

describe('where a person goes in net worth', () => {
    test('open people are a receivable or an informal debt; closed ones are left out either way', () => {
        const parties = [
            { netDebt: '1000', isNpa: 0 },
            { netDebt: '-400', isNpa: 0 },
            { netDebt: '17010.01', isNpa: 1 },
            { netDebt: '-10367.79', isNpa: 1 },
            { netDebt: '0', isNpa: 1 }
        ]
        expect(partyBuckets(parties)).toEqual({ receivables: 1000, informalDebt: 400, npa: 17010.01, waived: 10367.79 })
    })
})

describe('the name a closed person gets', () => {
    test('NPA when they owe you, Closed when you owe them', () => {
        expect(closedName('Iktidar', true, [])).toBe('Iktidar (NPA)')
        expect(closedName('Shahid juhi', false, [])).toBe('Shahid juhi (Closed)')
    })

    test('a second closing of the same name is numbered', () => {
        expect(closedName('Bhai', true, ['Bhai (NPA)', 'Bhai'])).toBe('Bhai (NPA 2)')
        expect(closedName('Bhai', true, ['bhai (npa)', 'Bhai (NPA 2)'])).toBe('Bhai (NPA 3)')
    })

    test('a long name is cut so the whole name still fits the 72 letters a name may have', () => {
        const name = closedName('x'.repeat(72), true, ['x'.repeat(66) + ' (NPA)'])
        expect(name.length).toBeLessThanOrEqual(72)
        expect(name.endsWith('(NPA 2)')).toBe(true)
    })

    test('reopening drops only that ending, and only when the plain name is free', () => {
        expect(reopenedName('Bhai (NPA)', [])).toBe('Bhai')
        expect(reopenedName('Bhai (NPA 2)', ['Bhai (NPA)'])).toBe('Bhai')
        expect(reopenedName('Bhai (NPA)', ['Bhai'])).toBe('Bhai (NPA)')
        expect(reopenedName('Bhai renamed', [])).toBe('Bhai renamed')
    })
})

describe('closing a person', () => {
    let update

    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        update = jest.spyOn(partyModel, 'updateInternal').mockResolvedValue(true)
        jest.spyOn(partyModel, 'namesByUserId').mockResolvedValue(['Iktidar'])
    })

    afterAll(async () => {
        jest.restoreAllMocks()
        await pool.end()
    })

    const person = (netDebt, isNpa = 0) => jest.spyOn(partyModel, 'findForUpdate').mockResolvedValue({ id: 5, publicId: ID, name: 'Iktidar', netDebt, isNpa })

    test('marks them NPA with the day, the reason and the new name; no balance moves', async () => {
        person('17010.01')
        const adjust = jest.spyOn(partyModel, 'updateNetDebtInternal')

        const res = await call('post', `/parties/${ID}/close`, { expected: 17010.01, date: today(), reason: 'Gone' })

        expect(res.statusCode).toBe(200)
        expect(update).toHaveBeenCalledWith(5, 'user-a', { isNpa: 1, name: 'Iktidar (NPA)', closedAt: today(), closedReason: 'Gone' }, expect.anything())
        expect(adjust).not.toHaveBeenCalled()
    })

    test('a person you owe is closed with the Closed name', async () => {
        person('-10367.79')
        const res = await call('post', `/parties/${ID}/close`, { expected: -10367.79, date: today() })
        expect(res.statusCode).toBe(200)
        expect(update.mock.calls[0][2]).toMatchObject({ name: 'Iktidar (Closed)', closedReason: null })
    })

    test('is refused when the balance has changed, is nil, or the person is closed already', async () => {
        person('500')
        expect((await call('post', `/parties/${ID}/close`, { expected: 400, date: today() })).statusCode).toBe(409)
        person('0')
        expect((await call('post', `/parties/${ID}/close`, { expected: 0, date: today() })).statusCode).toBe(400)
        person('500', 1)
        expect((await call('post', `/parties/${ID}/close`, { expected: 500, date: today() })).statusCode).toBe(409)
        expect(update).not.toHaveBeenCalled()
    })

    test('says not found for a person who is not there', async () => {
        jest.spyOn(partyModel, 'findForUpdate').mockResolvedValue(null)
        expect((await call('post', `/parties/${ID}/close`, { expected: 5, date: today() })).statusCode).toBe(404)
    })
})

describe('deleting a person', () => {
    let remove

    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        const connection = { query: jest.fn().mockResolvedValue([[]]), beginTransaction: jest.fn(), commit: jest.fn(), rollback: jest.fn(), release: jest.fn() }
        jest.spyOn(pool, 'getConnection').mockResolvedValue(connection)
        remove = jest.spyOn(partyModel, 'delete').mockResolvedValue(true)
    })

    test('works when nothing is owed either way', async () => {
        jest.spyOn(partyModel, 'findForUpdate').mockResolvedValue({ id: 5, publicId: ID, name: 'Ali', netDebt: '0.00', isNpa: 0 })
        expect((await call('delete', `/parties/${ID}`)).statusCode).toBe(200)
        expect(remove).toHaveBeenCalled()
    })

    test('is refused while money is owed, so it cannot slip out of net worth unseen', async () => {
        jest.spyOn(partyModel, 'findForUpdate').mockResolvedValue({ id: 5, publicId: ID, name: 'Ali', netDebt: '100.00', isNpa: 0 })
        const res = await call('delete', `/parties/${ID}`)
        expect(res.statusCode).toBe(409)
        expect(remove).not.toHaveBeenCalled()
    })

    test('says not found for a person who is not there', async () => {
        jest.spyOn(partyModel, 'findForUpdate').mockResolvedValue(null)
        expect((await call('delete', `/parties/${ID}`)).statusCode).toBe(404)
    })
})

describe('the person form', () => {
    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
    })

    test('cannot close anyone or set a balance; only reopening is allowed', async () => {
        const update = jest.spyOn(partyModel, 'update')
        expect((await call('patch', `/parties/${ID}`, { isNpa: true })).statusCode).toBe(422)
        expect((await call('patch', `/parties/${ID}`, { netDebt: 0 })).statusCode).toBe(422)
        expect(update).not.toHaveBeenCalled()
    })

    test('reopening clears the day and gives the plain name back when it is free', async () => {
        const update = jest.spyOn(partyModel, 'update').mockResolvedValue({})
        jest.spyOn(partyModel, 'findById').mockResolvedValue({ publicId: ID, name: 'Iktidar (NPA)', netDebt: '5', isNpa: true })
        jest.spyOn(partyModel, 'namesByUserId').mockResolvedValue(['Iktidar (NPA)'])

        const res = await call('patch', `/parties/${ID}`, { name: 'Iktidar (NPA)', isNpa: false })

        expect(res.statusCode).toBe(200)
        expect(update.mock.calls[0][2]).toEqual({ name: 'Iktidar', isNpa: false, closedAt: null, closedReason: null })
    })
})
