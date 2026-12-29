import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import deviceLockModel from '../src/model/deviceLockModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'
import config from '../src/config/config.js'

const user = { id: 7, publicId: 'uuid-7', email: 'a@example.com', firstName: 'A', role: 'user', hasPassword: 1, password: 'hash', isAccountConfirmed: 1 }
const lock = { id: 4, userId: 7, idleSeconds: 60, counter: 3, unlocked: false }

// what this browser still holds from the time it turned the app lock on
const lockedCookie = (userId = 7) => `refreshToken=${quiker.genrateToken({ userId, role: 'user', lockId: 4 }, config.REFRESH_TOKEN.SECRET, 3600)}`
const login = (cookie) => {
    const req = request(app).post('/api/v1/users/login').send({ email: 'a@example.com', password: 'Password@123' })
    return cookie ? req.set('Cookie', [cookie]) : req
}

let unlock
beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(databaseService, 'findUserByEmail').mockResolvedValue(user)
    jest.spyOn(quiker, 'comparePassword').mockResolvedValue(true)
    jest.spyOn(databaseService, 'updateUser').mockResolvedValue({})
    jest.spyOn(databaseService, 'findUserSettings').mockResolvedValue({})
    jest.spyOn(databaseService, 'getAccountsByUserId').mockResolvedValue([])
    jest.spyOn(databaseService, 'getCategoriesByUserId').mockResolvedValue([])
    jest.spyOn(deviceLockModel, 'findById').mockResolvedValue(lock)
    unlock = jest.spyOn(deviceLockModel, 'unlock').mockResolvedValue()
})
afterAll(() => pool.end())

describe('signing in on a browser that has the app lock on', () => {
    test('keeps the lock: the new session names the same lock and starts unlocked', async () => {
        const res = await login(lockedCookie())

        expect(res.statusCode).toBe(200)
        expect(quiker.verifyToken(res.body.data.accessToken, config.ACCESS_TOKEN.SECRET).lockId).toBe(4)
        expect(res.body.data.deviceLock).toEqual({ idleSeconds: 60 })
        expect(res.headers['set-cookie'].join()).toContain('accessToken=')
        expect(unlock).toHaveBeenCalledWith(4, 3)
    })

    test('a browser without a lock gets an ordinary session', async () => {
        const res = await login()

        expect(quiker.verifyToken(res.body.data.accessToken, config.ACCESS_TOKEN.SECRET).lockId).toBeUndefined()
        expect(res.body.data.deviceLock).toBeUndefined()
        expect(unlock).not.toHaveBeenCalled()
    })

    test('someone else\'s lock is not carried over', async () => {
        const res = await login(lockedCookie(99))

        expect(quiker.verifyToken(res.body.data.accessToken, config.ACCESS_TOKEN.SECRET).lockId).toBeUndefined()
        expect(unlock).not.toHaveBeenCalled()
    })

    test('a lock that was removed is not carried over', async () => {
        deviceLockModel.findById.mockResolvedValue(null)
        const res = await login(lockedCookie())

        expect(quiker.verifyToken(res.body.data.accessToken, config.ACCESS_TOKEN.SECRET).lockId).toBeUndefined()
    })
})
