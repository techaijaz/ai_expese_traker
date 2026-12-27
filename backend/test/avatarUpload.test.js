import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import fs from 'fs'
import os from 'os'
import path from 'path'

// A fresh server has no uploads folder at all (the Docker image does not ship public/): point the avatar folder at one that does not exist yet.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'avatar-'))
process.env.AVATAR_DIR = path.join(root, 'uploads', 'avatars')

const { default: request } = await import('supertest')
const { default: app } = await import('../src/app.js')
const { default: databaseService } = await import('../src/service/databaseService.js')
const { default: quiker } = await import('../src/util/quiker.js')
const { default: pool } = await import('../src/config/database.js')

const user = { id: 7, publicId: 'uuid-7', email: 'a@example.com', firstName: 'A', role: 'user', hasPassword: 1, password: 'hash', isAccountConfirmed: 1 }

beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
    jest.spyOn(databaseService, 'updateUser').mockResolvedValue()
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
})
afterAll(async () => {
    fs.rmSync(root, { recursive: true, force: true })
    await pool.end()
})

describe('avatar upload', () => {
    test('works on a server where the uploads folder does not exist yet', async () => {
        expect(fs.existsSync(process.env.AVATAR_DIR)).toBe(false)
        const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
        const res = await request(app)
            .put('/api/v1/users/avatar')
            .set('Authorization', 'Bearer x')
            .set('Cookie', ['accessToken=x'])
            .attach('avatar', png, { filename: 'me.png', contentType: 'image/png' })
        expect(res.status).toBe(200)
        const saved = fs.readdirSync(process.env.AVATAR_DIR)
        expect(saved).toHaveLength(1)
        expect(res.body.data.avatar).toBe(`uploads/avatars/${saved[0]}`)
    })
})
