import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import fs from 'fs'
import dayjs from 'dayjs'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import emailService from '../src/service/emailService.js'
import pool from '../src/config/database.js'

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
