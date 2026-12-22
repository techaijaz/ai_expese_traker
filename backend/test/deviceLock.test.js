import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../src/app.js'
import config from '../src/config/config.js'
import pool from '../src/config/database.js'
import databaseService from '../src/service/databaseService.js'
import deviceLockModel from '../src/model/deviceLockModel.js'
import deviceLockService from '../src/service/deviceLockService.js'
import quiker from '../src/util/quiker.js'
import { lockRateLimiter } from '../src/config/rateLimiter.js'

const user = { id: 7, publicId: 'uuid-7', email: 'a@example.com', role: 'user', isAccountConfirmed: 1 }
const realVerify = quiker.verifyToken.bind(quiker)
let lockRow

const row = (over = {}) => ({ id: 3, userId: 7, credentialId: 'cred', publicKey: 'pk', counter: 4, transports: 'internal', idleSeconds: 60, unlocked: false, secondsLeft: 0, windowSeconds: 60, ...over })
// a token from a browser whose app lock is on; 'x' stands for it in the tests
const signedIn = (req) => req.set('Cookie', ['accessToken=x'])
const cookieOf = (res, name) => (res.headers['set-cookie'] || []).find((c) => c.startsWith(`${name}=`))?.split(';')[0]

beforeEach(async () => {
    jest.restoreAllMocks()
    lockRow = row()
    jest.spyOn(databaseService, 'findUserById').mockImplementation(async () => user)
    jest.spyOn(quiker, 'verifyToken').mockImplementation((token, secret) => (token === 'x' ? { userId: 7, lockId: 3 } : realVerify(token, secret)))
    jest.spyOn(deviceLockModel, 'findById').mockImplementation(async () => lockRow)
    jest.spyOn(deviceLockModel, 'touch').mockResolvedValue()
    jest.spyOn(deviceLockModel, 'unlock').mockResolvedValue()
    jest.spyOn(deviceLockModel, 'lock').mockResolvedValue()
    jest.spyOn(deviceLockModel, 'remove').mockResolvedValue()
    jest.spyOn(deviceLockModel, 'setIdle').mockResolvedValue()
    jest.spyOn(deviceLockModel, 'create').mockResolvedValue(9)
    await lockRateLimiter.delete('7')
})
afterAll(() => pool.end())

describe('a locked browser gets no data from the server', () => {
    test.each([
        ['get', '/api/v1/accounts'],
        ['get', '/api/v1/transactions'],
        ['get', '/api/v1/users/self-identification'],
        ['post', '/api/v1/chat'],
        ['put', '/api/v1/device-lock'],
        ['delete', '/api/v1/device-lock'],
        ['post', '/api/v1/device-lock/register/options']
    ])('%s %s answers 423 while locked', async (method, url) => {
        const res = await signedIn(request(app)[method](url)).send({})
        expect(res.statusCode).toBe(423)
        expect(res.body.message).toMatch(/locked/i)
    })

    test('the same browser is let in once the server says it is unlocked', async () => {
        lockRow = row({ unlocked: true, secondsLeft: 50 })
        jest.spyOn(databaseService, 'getAccountsByUserId').mockResolvedValue([])
        const res = await signedIn(request(app).get('/api/v1/accounts'))
        expect(res.statusCode).toBe(200)
    })

    test('using the app keeps it unlocked: the window is pushed on once half is gone', async () => {
        jest.spyOn(databaseService, 'getAccountsByUserId').mockResolvedValue([])
        lockRow = row({ unlocked: true, secondsLeft: 50, windowSeconds: 60 })
        await signedIn(request(app).get('/api/v1/accounts'))
        expect(deviceLockModel.touch).not.toHaveBeenCalled()
        lockRow = row({ unlocked: true, secondsLeft: 10, windowSeconds: 60 })
        await signedIn(request(app).get('/api/v1/accounts'))
        expect(deviceLockModel.touch).toHaveBeenCalledWith(3)
    })

    test('a lock that was removed or belongs to someone else ends the session', async () => {
        lockRow = null
        expect((await signedIn(request(app).get('/api/v1/accounts'))).statusCode).toBe(401)
        lockRow = row({ userId: 8, unlocked: true })
        expect((await signedIn(request(app).get('/api/v1/accounts'))).statusCode).toBe(401)
    })

    test('the status route still answers while locked, so the page can show the lock screen', async () => {
        const res = await signedIn(request(app).get('/api/v1/device-lock'))
        expect(res.statusCode).toBe(200)
        expect(res.body.data).toEqual({ enabled: true, locked: true, idleSeconds: 60 })
    })

    test('a browser without the lock is told so', async () => {
        quiker.verifyToken.mockImplementation(() => ({ userId: 7 }))
        const res = await signedIn(request(app).get('/api/v1/device-lock'))
        expect(res.body.data).toEqual({ enabled: false, locked: false, idleSeconds: 0 })
    })
})

describe('the one-time challenge cookie', () => {
    test('cannot be used as an access token', async () => {
        jest.spyOn(deviceLockService, 'authenticationOptions').mockResolvedValue({ challenge: 'c-unlock' })
        const options = await signedIn(request(app).post('/api/v1/device-lock/unlock/options'))
        const challenge = cookieOf(options, 'lockChallenge').split('=')[1]
        // the lock row is not in play: this is what someone copying the cookie out of DevTools would try
        const asBearer = await request(app).get('/api/v1/accounts').set('Authorization', `Bearer ${challenge}`)
        const asCookie = await request(app).get('/api/v1/accounts').set('Cookie', [`accessToken=${challenge}`])
        expect(asBearer.statusCode).toBe(401)
        expect(asCookie.statusCode).toBe(401)
    })
})

describe('unlocking', () => {
    const askForChallenge = async () => {
        jest.spyOn(deviceLockService, 'authenticationOptions').mockResolvedValue({ challenge: 'c-unlock' })
        const res = await signedIn(request(app).post('/api/v1/device-lock/unlock/options'))
        expect(res.statusCode).toBe(200)
        return cookieOf(res, 'lockChallenge')
    }

    test('a right answer unlocks and stores the new counter', async () => {
        const challenge = await askForChallenge()
        jest.spyOn(deviceLockService, 'verifyAuthentication').mockResolvedValue(5)
        const res = await request(app).post('/api/v1/device-lock/unlock/verify').set('Cookie', ['accessToken=x', challenge]).send({ response: { id: 'cred' } })
        expect(res.statusCode).toBe(200)
        expect(deviceLockModel.unlock).toHaveBeenCalledWith(3, 5)
        expect(deviceLockService.verifyAuthentication).toHaveBeenCalledWith(expect.objectContaining({ challenge: 'c-unlock' }))
    })

    test('a wrong answer stays locked', async () => {
        const challenge = await askForChallenge()
        jest.spyOn(deviceLockService, 'verifyAuthentication').mockResolvedValue(null)
        const res = await request(app).post('/api/v1/device-lock/unlock/verify').set('Cookie', ['accessToken=x', challenge]).send({ response: { id: 'cred' } })
        expect(res.statusCode).toBe(401)
        expect(deviceLockModel.unlock).not.toHaveBeenCalled()
    })

    test('an answer with no challenge from this browser is refused', async () => {
        jest.spyOn(deviceLockService, 'verifyAuthentication').mockResolvedValue(5)
        const res = await signedIn(request(app).post('/api/v1/device-lock/unlock/verify')).send({ response: { id: 'cred' } })
        expect(res.statusCode).toBe(400)
        expect(deviceLockModel.unlock).not.toHaveBeenCalled()
    })

    test('lock puts it back to locked', async () => {
        lockRow = row({ unlocked: true, secondsLeft: 50 })
        const res = await signedIn(request(app).post('/api/v1/device-lock/lock'))
        expect(res.statusCode).toBe(200)
        expect(deviceLockModel.lock).toHaveBeenCalledWith(3)
    })

    test('signing out works while locked and removes the lock', async () => {
        const res = await signedIn(request(app).put('/api/v1/users/logout'))
        expect(res.statusCode).toBe(200)
        expect(deviceLockModel.remove).toHaveBeenCalledWith(3)
    })
})

describe('turning the lock on', () => {
    // an ordinary browser, signed in with no lock
    const plain = () => quiker.verifyToken.mockImplementation((token, secret) => (token === 'x' ? { userId: 7 } : realVerify(token, secret)))
    const askForChallenge = async () => {
        jest.spyOn(deviceLockService, 'registrationOptions').mockResolvedValue({ challenge: 'c-register' })
        const res = await signedIn(request(app).post('/api/v1/device-lock/register/options'))
        expect(res.statusCode).toBe(200)
        return cookieOf(res, 'lockChallenge')
    }
    const saved = { credentialId: 'cred', publicKey: 'pk', counter: 0, transports: 'internal' }

    test('a good answer saves the lock and hands out tokens that name it', async () => {
        plain()
        const challenge = await askForChallenge()
        jest.spyOn(deviceLockService, 'verifyRegistration').mockResolvedValue(saved)
        const res = await request(app).post('/api/v1/device-lock/register/verify').set('Cookie', ['accessToken=x', challenge]).send({ response: { id: 'cred' }, idleSeconds: 300 })

        expect(res.statusCode).toBe(200)
        expect(deviceLockModel.create).toHaveBeenCalledWith({ userId: 7, idleSeconds: 300, ...saved })
        expect(jwt.decode(res.body.data.accessToken)).toMatchObject({ userId: 7, lockId: 9 })
        // the refresh token in the cookie names the lock too, so the lock cannot be shed by refreshing
        const refresh = cookieOf(res, 'refreshToken').split('=')[1]
        expect(jwt.verify(refresh, config.REFRESH_TOKEN.SECRET)).toMatchObject({ userId: 7, lockId: 9 })
    })

    test('an answer the phone could not confirm saves nothing', async () => {
        plain()
        const challenge = await askForChallenge()
        jest.spyOn(deviceLockService, 'verifyRegistration').mockResolvedValue(null)
        const res = await request(app).post('/api/v1/device-lock/register/verify').set('Cookie', ['accessToken=x', challenge]).send({ response: {}, idleSeconds: 60 })
        expect(res.statusCode).toBe(400)
        expect(deviceLockModel.create).not.toHaveBeenCalled()
    })

    test('only right away, 1 minute or 5 minutes are allowed', async () => {
        plain()
        const res = await signedIn(request(app).post('/api/v1/device-lock/register/verify')).send({ response: {}, idleSeconds: 99999 })
        expect(res.statusCode).toBe(422)
        expect(deviceLockModel.create).not.toHaveBeenCalled()
    })
})

describe('renewing the session of a locked browser', () => {
    const lockedRefreshToken = (claims = { userId: 7, role: 'user', lockId: 3 }) => jwt.sign(claims, config.REFRESH_TOKEN.SECRET, { expiresIn: 600 })

    test('the new access token keeps naming the lock, and does not unlock it', async () => {
        const res = await request(app).post('/api/v1/users/refresh-token').set('Cookie', [`refreshToken=${lockedRefreshToken()}`]).send({})
        expect(res.statusCode).toBe(200)
        expect(jwt.decode(res.body.data.accessToken)).toMatchObject({ userId: 7, lockId: 3 })
        expect(deviceLockModel.unlock).not.toHaveBeenCalled()
    })

    test('a lock that is gone cannot renew', async () => {
        lockRow = null
        jest.spyOn(databaseService, 'getRefreshToken').mockResolvedValue(null)
        const res = await request(app).post('/api/v1/users/refresh-token').set('Cookie', [`refreshToken=${lockedRefreshToken()}`]).send({})
        expect(res.statusCode).toBe(401)
    })
})
