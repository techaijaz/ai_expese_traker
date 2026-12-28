import { jest, describe, test, expect, beforeEach } from '@jest/globals'
import pool from '../src/config/database.js'
import { alertUser } from '../src/job/alertJob.js'
import notificationModel from '../src/model/notificationModel.js'
import upcomingModel from '../src/model/upcomingModel.js'
import settingsModel from '../src/model/settingsModel.js'
import budgetService from '../src/service/budgetService.js'

const user = { id: 7, timezone: 'Asia/Kolkata' }
const bill = (over = {}) => ({ title: 'SBI CC bill', amount: 22999.58, dueDate: '2026-12-21', kind: 'card', id: 'a-1', ...over })
const budget = (over = {}) => ({ id: 'b-1', categoryName: 'Groceries', budgetAmount: 10000, spentAmount: 8000, percent: 80, ...over })

describe('bill and budget alerts', () => {
    let once
    beforeEach(() => {
        jest.restoreAllMocks()
        jest.useFakeTimers({ now: new Date('2026-12-20T06:00:00Z'), doNotFake: ['nextTick', 'setImmediate'] })
        once = jest.spyOn(notificationModel, 'createOnce').mockResolvedValue({})
        jest.spyOn(settingsModel, 'findByUserId').mockResolvedValue({ currency: 'INR' })
        jest.spyOn(upcomingModel, 'findDue').mockResolvedValue([])
        jest.spyOn(budgetService, 'getBudgetProgress').mockResolvedValue([])
    })

    const sent = () => once.mock.calls.map(([key, n]) => ({ key, ...n }))

    test('a bill 3 days away or nearer is announced, a later one is not', async () => {
        upcomingModel.findDue.mockResolvedValue([bill({ dueDate: '2026-12-23' }), bill({ id: 'a-2', dueDate: '2026-12-24' })])

        await alertUser(user)

        expect(sent()).toHaveLength(1)
        expect(sent()[0]).toMatchObject({ userId: 7, title: 'SBI CC bill due in 3 days', message: '₹22,999.58 due 23 Dec', type: 'WARNING' })
    })

    test('an unpaid bill gets one alert a day, an overdue one in red', async () => {
        upcomingModel.findDue.mockResolvedValue([bill({ dueDate: '2026-12-18' })])
        await alertUser(user)
        jest.setSystemTime(new Date('2026-12-21T06:00:00Z'))
        await alertUser(user)

        const [first, second] = sent()
        expect(first).toMatchObject({ title: 'SBI CC bill overdue by 2 days', type: 'ERROR' })
        expect(second.title).toBe('SBI CC bill overdue by 3 days')
        expect(first.key).not.toBe(second.key)
    })

    test('a paid bill is no longer listed, so nothing is sent', async () => {
        await alertUser(user)

        expect(once).not.toHaveBeenCalled()
    })

    test('a budget warns at 80%, and again once when crossed', async () => {
        budgetService.getBudgetProgress.mockResolvedValue([budget(), budget({ id: 'b-2', categoryName: 'Fuel', percent: 79, spentAmount: 790 }), budget({ id: 'b-3', categoryName: 'Dining', percent: 104, spentAmount: 10450 })])

        await alertUser(user)

        expect(sent().map((n) => [n.key, n.title, n.type])).toEqual([
            ['budget:b-1:2026-12:warn', 'Groceries budget 80% used', 'WARNING'],
            ['budget:b-3:2026-12:over', 'Dining budget crossed', 'ERROR']
        ])
        expect(sent()[1].message).toBe('₹10,450 spent of ₹10,000 (₹450 over)')
    })

    test('99.6% of a budget is a warning, not "crossed"', async () => {
        budgetService.getBudgetProgress.mockResolvedValue([budget({ percent: 100, spentAmount: 9960 })])

        await alertUser(user)

        expect(sent()[0]).toMatchObject({ key: 'budget:b-1:2026-12:warn', message: '₹9,960 of ₹10,000 spent this month' })
    })

    test('amounts are written in the person\'s own currency, not always rupees', async () => {
        settingsModel.findByUserId.mockResolvedValue({ currency: 'USD' })
        upcomingModel.findDue.mockResolvedValue([bill({ dueDate: '2026-12-23' })])
        budgetService.getBudgetProgress.mockResolvedValue([budget({ percent: 104, spentAmount: 10450 })])

        await alertUser(user)

        expect(sent()[0].message).toBe('$22,999.58 due 23 Dec')
        expect(sent()[1].message).toBe('$10,450 spent of $10,000 ($450 over)')
    })

    test('a person with no settings row still gets rupees', async () => {
        settingsModel.findByUserId.mockResolvedValue(null)
        upcomingModel.findDue.mockResolvedValue([bill({ dueDate: '2026-12-23' })])

        await alertUser(user)

        expect(sent()[0].message).toBe('₹22,999.58 due 23 Dec')
    })

    test('a bill overdue for over 30 days is left to Pay next', async () => {
        upcomingModel.findDue.mockResolvedValue([bill({ dueDate: '2026-11-15' })])

        await alertUser(user)

        expect(once).not.toHaveBeenCalled()
    })

    test('the month is the person\'s own, even in the first hours of the 1st', async () => {
        jest.setSystemTime(new Date('2026-12-31T20:00:00Z')) // 1 Jan 01:30 in India
        await alertUser(user)

        expect(budgetService.getBudgetProgress).toHaveBeenCalledWith(7, 330, null)
    })
})

describe('an alert is sent once per key', () => {
    test('a key already used creates no notification', async () => {
        jest.restoreAllMocks()
        jest.spyOn(pool, 'query').mockResolvedValue([{ affectedRows: 0 }])
        const create = jest.spyOn(notificationModel, 'create')

        expect(await notificationModel.createOnce('k', { userId: 7, title: 't', message: 'm' })).toBeNull()
        expect(pool.query.mock.calls[0][0]).toMatch(/INSERT IGNORE INTO sent_alerts/)
        expect(create).not.toHaveBeenCalled()
        await pool.end()
    })
})
