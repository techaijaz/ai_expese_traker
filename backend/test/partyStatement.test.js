import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService, { entryEffects } from '../src/service/databaseService.js'
import partyModel from '../src/model/partyModel.js'
import transactionModel from '../src/model/transactionModel.js'
import writeOffModel from '../src/model/writeOffModel.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'
import { buildStatement, statementCsv } from '../src/util/partyStatement.js'

const ID = '550e8400-e29b-41d4-a716-446655440000'
const user = { id: 'user-a', publicId: 'user-a', firstName: 'A', lastName: 'B', email: 'a@test.com', role: 'user' }
const get = (path) => request(app).get(`/api/v1${path}`).set('Cookie', ['accessToken=t']).buffer(true).parse((res, cb) => {
    const chunks = []
    res.on('data', (c) => chunks.push(c))
    res.on('end', () => cb(null, Buffer.concat(chunks)))
})

const entry = (day, move, note = 'x', at = `${day}T10:00:00`) => ({ day, at, note, move })

describe('what a statement adds up to', () => {
    test('opening + gave - got is closing, and closing is the real balance', () => {
        const s = buildStatement({
            netDebt: 700,
            entries: [entry('2026-01-05', 1000), entry('2026-01-10', -400), entry('2026-02-01', 100)]
        })
        expect(s).toMatchObject({ opening: 0, gave: 1100, got: 400, closing: 700, unlisted: 0 })
        expect(s.opening + s.gave - s.got).toBe(s.closing)
        expect(s.rows.map((r) => r.balance)).toEqual([1000, 600, 700])
    })

    test('a start day moves everything before it into the opening balance', () => {
        const s = buildStatement({ netDebt: 700, entries: [entry('2026-01-05', 1000), entry('2026-01-10', -400), entry('2026-02-01', 100)], from: '2026-01-11' })
        expect(s).toMatchObject({ opening: 600, gave: 100, got: 0, closing: 700 })
        expect(s.rows).toHaveLength(1)
    })

    test('an end day keeps the whole of that day and stops the balance there', () => {
        const s = buildStatement({ netDebt: 700, entries: [entry('2026-01-05', 1000), entry('2026-01-10', -400), entry('2026-02-01', 100)], to: '2026-01-10' })
        expect(s).toMatchObject({ gave: 1000, got: 400, closing: 600 })
    })

    test('a write-off is a line of its own and brings the balance to zero', () => {
        const s = buildStatement({
            netDebt: 0,
            entries: [entry('2026-01-05', 500)],
            writeOffs: [{ day: '2026-03-01', at: '2026-03-01T09:00:00', note: 'Settled without payment', move: -500 }]
        })
        expect(s.rows.map((r) => r.kind)).toEqual(['entry', 'writeOff'])
        expect(s).toMatchObject({ got: 500, closing: 0 })
    })

    test('a balance with no entry behind it is shown as unlisted and still ends at the real balance', () => {
        const s = buildStatement({ netDebt: 1250.5, entries: [entry('2026-01-05', 1000)] })
        expect(s.unlisted).toBe(250.5)
        expect(s.opening).toBe(250.5)
        expect(s.closing).toBe(1250.5)
    })

    test('a person you owe has a negative balance all the way', () => {
        const s = buildStatement({ netDebt: -300, entries: [entry('2026-01-05', -500), entry('2026-01-06', 200)] })
        expect(s).toMatchObject({ opening: 0, gave: 200, got: 500, closing: -300 })
    })

    test('the same day keeps the order the entries were made in, and pennies do not drift over hundreds of rows', () => {
        const entries = Array.from({ length: 300 }, (_, i) => entry('2026-01-05', i % 2 ? -0.1 : 0.2, `n${i}`, `2026-01-05T10:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`))
        const net = Math.round(entries.reduce((sum, e) => sum + Math.round(e.move * 100), 0)) / 100
        const s = buildStatement({ netDebt: net, entries })
        expect(s.rows).toHaveLength(300)
        expect(s.rows[0].note).toBe('n0')
        expect(s.closing).toBe(net)
        expect(s.unlisted).toBe(0)
    })
})

describe('the sign of an entry is the one the balance already uses', () => {
    test('lending and paying out add; borrowing and being paid back take away; aliases too', () => {
        const move = (type, debtType) => entryEffects({ type, debtType, amount: 10 }).party
        expect([move('debt', 'LENT'), move('debt', 'BORROWED'), move('repayment', 'REPAY_IN'), move('repayment', 'REPAYMENT_IN'), move('repayment', 'REPAY_OUT'), move('repayment', 'REPAYMENT_OUT')]).toEqual([10, -10, -10, -10, 10, 10])
    })
})

describe('GET /parties/:id/statement', () => {
    beforeEach(() => {
        jest.restoreAllMocks()
        jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: user.id })
        jest.spyOn(databaseService, 'findUserById').mockResolvedValue(user)
        jest.spyOn(partyModel, 'findById').mockResolvedValue({ publicId: ID, name: 'Iktidar (NPA)', netDebt: '17010.01', isNpa: true, closedAt: '2026-12-28', closedReason: 'Gone' })
        jest.spyOn(partyModel, 'findByPublicIdInternal').mockResolvedValue({ id: 5 })
        jest.spyOn(transactionModel, 'findPartyEntries').mockResolvedValue([
            { day: '2026-01-05', createdAt: '2026-01-05T10:00:00', title: 'Loan', notes: '', type: 'debt', debtType: 'LENT', amount: '20000.00' },
            { day: '2026-02-05', createdAt: '2026-02-05T10:00:00', title: 'Back', notes: 'part payment', type: 'repayment', debtType: 'REPAY_IN', amount: '2989.99' }
        ])
        jest.spyOn(writeOffModel, 'findByParty').mockResolvedValue([])
    })

    afterAll(async () => {
        jest.restoreAllMocks()
        await pool.end().catch(() => {}) // the pool may still be failing its first connect, as there is no database here
    })

    test('sends a PDF as a download', async () => {
        const res = await get(`/parties/${ID}/statement`)
        expect(res.statusCode).toBe(200)
        expect(res.headers['content-type']).toMatch(/application\/pdf/)
        expect(res.headers['content-disposition']).toMatch(/attachment; filename="statement_Iktidar_NPA_\d{4}-\d{2}-\d{2}\.pdf"/)
        expect(res.body.subarray(0, 4).toString()).toBe('%PDF')
        expect(transactionModel.findPartyEntries).toHaveBeenCalledWith('user-a', 5)
    })

    test('sends the same statement as CSV, with spreadsheet formulas made harmless', async () => {
        const res = await get(`/parties/${ID}/statement?format=csv`)
        expect(res.statusCode).toBe(200)
        expect(res.headers['content-type']).toMatch(/text\/csv/)
        expect(res.headers['content-disposition']).toMatch(/attachment; filename="statement_Iktidar_NPA_\d{4}-\d{2}-\d{2}\.csv"/)
        const lines = res.body.toString('utf8').replace(/^\uFEFF/, '').trim().split('\r\n')
        expect(lines[0]).toBe('Date,Note,You gave,You got back,Balance')
        expect(lines[1]).toMatch(/^,Opening balance,,,/)
        expect(lines.length).toBeGreaterThan(1)
        expect((await get(`/parties/${ID}/statement?format=xml`)).statusCode).toBe(422)
    })

    test('a note that starts like a formula is quoted, and a comma or quote stays in its cell', () => {
        const csv = statementCsv({ opening: 0, rows: [{ day: '2026-01-01', kind: 'entry', note: '=HYPERLINK("x"), ok', gave: 10, got: 0, balance: 10 }] })
        expect(csv).toContain('"\'=HYPERLINK(""x""), ok"')
    })

    test('says not found for a person who is not there', async () => {
        partyModel.findById.mockResolvedValue(null)
        expect((await get(`/parties/${ID}/statement`)).statusCode).toBe(404)
    })

    test('refuses a bad day, or an end before the start', async () => {
        expect((await get(`/parties/${ID}/statement?from=yesterday`)).statusCode).toBe(422)
        expect((await get(`/parties/${ID}/statement?from=2026-03-01&to=2026-02-01`)).statusCode).toBe(422)
        expect((await get(`/parties/${ID}/statement?from=2026-01-01&to=2026-02-01`)).statusCode).toBe(200)
    })
})
