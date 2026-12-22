import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import fs from 'fs'
import dayjs from 'dayjs'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import emailService from '../src/service/emailService.js'
import pool from '../src/config/database.js'
import config from '../src/config/config.js'

const user = { id: 7, publicId: 'uuid-7', email: 'a@example.com', firstName: 'A', role: 'user', hasPassword: 1, password: 'hash', isAccountConfirmed: 1 }

beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
    jest.spyOn(emailService, 'sendEmail').mockResolvedValue()
})
afterAll(() => pool.end())

describe('data export', () => {
    test('never carries the password or any login token', async () => {
        const row = {
            id: 7, publicId: 'uuid-7', email: 'a@example.com', firstName: 'A', password: 'hash', refreshToken: 'rt',
            passwordResetToken: 'prt', passwordResetExpiry: 1, accountConfirmationToken: 'act', accountConfirmationCode: '123456'
        }
        jest.spyOn(pool, 'getConnection').mockResolvedValue({
            query: async (sql) => [sql.includes('FROM users') ? [{ ...row }] : []],
            release: () => {}
        })

        const [exported] = (await databaseService.exportUserData(7)).users

        expect(exported.email).toBe('a@example.com')
        for (const secret of ['password', 'refreshToken', 'passwordResetToken', 'passwordResetExpiry', 'accountConfirmationToken', 'accountConfirmationCode']) {
            expect(exported).not.toHaveProperty(secret)
        }
    })
})

describe('profile photo', () => {
    test('is saved as the image type it claims, never under the sender’s file name', async () => {
        jest.spyOn(databaseService, 'updateUser').mockResolvedValue({})
        fs.mkdirSync('public/uploads/avatars', { recursive: true })

        const up = await request(app)
            .put('/api/v1/users/avatar')
            .set('Cookie', ['accessToken=x'])
            .attach('avatar', Buffer.from('<script>1</script>'), { filename: 'x.html', contentType: 'image/png' })
        const path = up.body.data.avatar
        const served = await request(app).get('/' + path)
        fs.unlinkSync('public/' + path)

        expect(path).toMatch(/\.png$/)
        expect(served.headers['content-type']).toMatch(/^image\/png/)
    })
})

describe('a new password signs the other sessions out', () => {
    test('changing it replaces the refresh token and keeps this session signed in', async () => {
        const update = jest.spyOn(databaseService, 'updateUser').mockResolvedValue({})
        jest.spyOn(quiker, 'comparePassword').mockResolvedValue(true)
        jest.spyOn(quiker, 'hashedPassword').mockResolvedValue('new-hash')

        const res = await request(app)
            .put('/api/v1/users/change-password')
            .set('Cookie', ['accessToken=x'])
            .send({ oldPassword: 'OldPass1!', newPassword: 'NewPass1!' })

        expect(res.statusCode).toBe(200)
        const { refreshToken } = update.mock.calls.at(-1)[1]
        expect(refreshToken).toEqual(expect.any(String))
        expect(res.headers['set-cookie'].join()).toContain(`refreshToken=${refreshToken}`)
        expect(res.body.data.accessToken).toEqual(expect.any(String))
    })

    test('resetting a forgotten one drops the refresh token', async () => {
        const update = jest.spyOn(databaseService, 'updateUser').mockResolvedValue({})
        jest.spyOn(databaseService, 'findUserByPasswordResetToken').mockResolvedValue({ ...user, passwordResetExpiry: dayjs().add(1, 'hour').valueOf() })
        jest.spyOn(quiker, 'hashedPassword').mockResolvedValue('new-hash')

        const res = await request(app).post('/api/v1/users/reset-password/tok').send({ newPassword: 'NewPass1!' })

        expect(res.statusCode).toBe(200)
        expect(update).toHaveBeenCalledWith(user.id, expect.objectContaining({ refreshToken: null }))
    })
})

describe('one refresh token shared by the web app and the phone', () => {
    const now = () => Math.floor(Date.now() / 1000)
    const login = () => request(app).post('/api/v1/users/login').send({ email: 'a@example.com', password: 'Password@123' })
    const stored = (payload) => {
        jest.spyOn(databaseService, 'findUserByEmail').mockResolvedValue({ ...user, refreshToken: 'stored' })
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id, ...payload })
        jest.spyOn(quiker, 'comparePassword').mockResolvedValue(true)
        jest.spyOn(databaseService, 'findUserSettings').mockResolvedValue({})
        jest.spyOn(databaseService, 'getAccountsByUserId').mockResolvedValue([])
        jest.spyOn(databaseService, 'getCategoriesByUserId').mockResolvedValue([])
        return jest.spyOn(databaseService, 'updateUser').mockResolvedValue({})
    }
    const fresh = { iat: now() - 100, exp: now() - 100 + config.REFRESH_TOKEN.EXPIRY }

    test('a login hands back the stored token and leaves it in the database', async () => {
        const update = stored(fresh)
        const res = await login()

        expect(res.statusCode).toBe(200)
        expect(res.body.data.refreshToken).toBe('stored')
        expect(res.headers['set-cookie'].join()).toContain('refreshToken=stored')
        expect(update.mock.calls.at(-1)[1]).not.toHaveProperty('refreshToken')
    })

    test('a token issued with the old 30-day lifetime is replaced by a full one', async () => {
        const update = stored({ iat: now() - 100, exp: now() - 100 + 3600 * 24 * 30 })
        const res = await login()

        expect(res.body.data.refreshToken).not.toBe('stored')
        expect(update.mock.calls.at(-1)[1].refreshToken).toBe(res.body.data.refreshToken)
    })

    test('a token with less than a day left is replaced', async () => {
        const update = stored({ iat: now() - config.REFRESH_TOKEN.EXPIRY + 3600, exp: now() + 3600 })
        const res = await login()

        expect(res.body.data.refreshToken).not.toBe('stored')
        expect(update.mock.calls.at(-1)[1].refreshToken).toBe(res.body.data.refreshToken)
    })

    test('a token signed for another user is never handed out', async () => {
        const update = stored(fresh)
        quiker.verifyToken.mockReturnValue({ userId: 999, ...fresh })
        const res = await login()

        expect(res.body.data.refreshToken).not.toBe('stored')
        expect(update.mock.calls.at(-1)[1].refreshToken).toBe(res.body.data.refreshToken)
    })

    test('logging out clears this browser but keeps the token for the other device', async () => {
        const update = jest.spyOn(databaseService, 'updateUser').mockResolvedValue({})
        const res = await request(app).put('/api/v1/users/logout').set('Cookie', ['accessToken=x', 'refreshToken=stored'])

        expect(res.statusCode).toBe(200)
        expect(update).not.toHaveBeenCalled()
        expect(res.headers['set-cookie'].join()).toMatch(/refreshToken=;/)
    })

    test('a password change still ends every other session', async () => {
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue({ ...user, refreshToken: 'stored' })
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id, ...fresh })
        const update = jest.spyOn(databaseService, 'updateUser').mockResolvedValue({})
        jest.spyOn(quiker, 'comparePassword').mockResolvedValue(true)
        jest.spyOn(quiker, 'hashedPassword').mockResolvedValue('new-hash')

        const res = await request(app).put('/api/v1/users/change-password').set('Cookie', ['accessToken=x']).send({ oldPassword: 'OldPass1!', newPassword: 'NewPass1!' })

        expect(res.statusCode).toBe(200)
        expect(update.mock.calls.at(-1)[1].refreshToken).toEqual(expect.any(String))
        expect(update.mock.calls.at(-1)[1].refreshToken).not.toBe('stored')
    })
})
