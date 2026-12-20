import { describe, test, expect } from '@jest/globals'
import dayjs from 'dayjs'
import { realPace, project, inTodaysMoney, monthsToReach, monthlyNeeded, planValue, savingNeeded, returnNeeded, cardAsDebt, payoffPlan, CARD_APR } from '../src/util/outlookUtils.js'

const NOW = dayjs('2026-12-13')
const point = (date, netWorth) => ({ date, netWorth })

describe('real pace', () => {
    test('one point, or less than two months of history, is still collecting', () => {
        expect(realPace([point('2026-12-13', 100)], NOW)).toEqual({ status: 'collecting' })
        expect(realPace([point('2026-11-20', 100), point('2026-12-13', 110)], NOW)).toEqual({ status: 'collecting' })
    })

    test('a year of history gives the plain yearly growth', () => {
        const pace = realPace([point('2025-12-13', 1341900), point('2026-12-13', 1435800)], NOW)
        expect(pace.status).toBe('ready')
        expect(pace.pct).toBeCloseTo(7.0, 1)
        expect(pace.months).toBe(12)
    })

    test('a shorter history is stretched to a year, and says how many months it used', () => {
        // 10% growth in 6 months is about 21% a year
        const pace = realPace([point('2026-06-13', 1000000), point('2026-12-13', 1100000)], NOW)
        expect(pace.months).toBe(6)
        expect(pace.pct).toBeCloseTo(21, 0)
    })

    test('picks the saved month closest to a year ago, so a 1st-of-the-month point still counts as twelve months', () => {
        // 12 months and 12 days back: more than 366 days, but the closest to a year
        const pace = realPace([point('2025-12-01', 1000000), point('2026-12-13', 1100000)], NOW)
        expect(pace.months).toBe(12)
    })

    test('uses the point about a year ago, not the oldest one saved', () => {
        const pace = realPace([point('2023-01-01', 1), point('2025-12-20', 1000000), point('2026-12-13', 1100000)], NOW)
        expect(pace.pct).toBeCloseTo(10, 0)
    })

    test('a net worth at or below zero has no growth percentage', () => {
        expect(realPace([point('2026-01-13', -50000), point('2026-12-13', 20000)], NOW).status).toBe('unavailable')
        expect(realPace([point('2026-01-13', 50000), point('2026-12-13', -20000)], NOW).status).toBe('unavailable')
    })
})

describe('projection', () => {
    test('compounds a positive net worth', () => {
        expect(project(1435800, 10, 5)).toBeCloseTo(2312370.2, 0)
        expect(project(1435800, 7, 10)).toBeCloseTo(2824436.0, -1)
    })

    test('never compounds a net worth at or below zero, which would make a debt grow', () => {
        expect(project(-100000, 10, 5)).toBeNull()
        expect(project(0, 10, 5)).toBeNull()
    })

    test('in today\'s money it is smaller by the yearly rise in prices', () => {
        expect(inTodaysMoney(3724095, 10, 6)).toBeCloseTo(2079515, -2)
        expect(inTodaysMoney(null, 10)).toBeNull()
    })
})

describe('milestones and targets', () => {
    test('months to reach an amount', () => {
        expect(monthsToReach(1435800, 2500000, 10)).toBe(70)
        expect(monthsToReach(3000000, 2500000, 10)).toBe(0)
        expect(monthsToReach(1435800, 2500000, 0)).toBeNull()
        expect(monthsToReach(-5, 2500000, 10)).toBeNull()
    })

    test('the monthly amount to reach a target is what covers the shortfall', () => {
        const pmt = monthlyNeeded(1435800, 5000000, 7, 108)
        expect(pmt).toBeCloseTo(15750, -2)
        // putting that aside every month, growing monthly at 7%, lands on the target
        const i = 0.07 / 12
        const total = 1435800 * Math.pow(1.07, 9) + pmt * ((Math.pow(1 + i, 108) - 1) / i)
        expect(total).toBeCloseTo(5000000, -1)
    })

    test('nothing more is needed when the target is already within reach', () => {
        expect(monthlyNeeded(4000000, 5000000, 10, 108)).toBe(0)
    })
})

describe('the target plan', () => {
    const other = -200000
    const inv = 400000
    const target = 7000000
    const months = 120

    test('with nothing saved and no growth, the person has what they have', () => {
        expect(planValue(other, inv, 0, 0, months)).toBe(200000)
    })

    test('the saving it asks for lands on the target', () => {
        const s = savingNeeded(other, inv, 10, months, target)
        expect(planValue(other, inv, 10, s, months)).toBeCloseTo(target, -1)
    })

    test('the growth it asks for lands on the target', () => {
        const r = returnNeeded(other, inv, 20000, months, target)
        expect(r).toBeGreaterThan(0)
        // the rate is kept to two decimals, so it lands within a hair of the target
        expect(Math.abs(planValue(other, inv, r, 20000, months) - target) / target).toBeLessThan(0.001)
    })

    test('no saving is needed when the target is already within reach, and growth is no help when nothing can grow', () => {
        expect(savingNeeded(0, 9000000, 10, months, target)).toBe(0)
        expect(returnNeeded(0, 0, 0, months, 100)).toBeNull()
    })
})

describe('paying off debts', () => {
    const debts = [
        cardAsDebt('HDFC card', 24200),
        cardAsDebt('ICICI card', 14000),
        { name: 'Personal loan', kind: 'Loan', balance: 160000, apr: 14, minPayment: 9000 },
        { name: 'Car loan', kind: 'Loan', balance: 260000, apr: 9.5, minPayment: 12400 }
    ]

    test('a card gets the assumed rate and a minimum of 5%, never under 500 nor over the balance', () => {
        expect(cardAsDebt('A', 24200)).toMatchObject({ apr: CARD_APR, minPayment: 1210 })
        expect(cardAsDebt('B', 3000).minPayment).toBe(500)
        expect(cardAsDebt('C', 300).minPayment).toBe(300)
    })

    test('highest rate goes first and every debt is cleared', () => {
        const plan = payoffPlan(debts, 10000)
        expect(plan.order.map((o) => o.name)).toEqual(['HDFC card', 'ICICI card', 'Personal loan', 'Car loan'])
        expect(plan.order.every((o) => o.clearedInMonths > 0)).toBe(true)
        // cleared one after the other
        const months = plan.order.map((o) => o.clearedInMonths)
        expect([...months].sort((a, b) => a - b)).toEqual(months)
    })

    test('the plan finishes sooner and pays less interest than minimums only', () => {
        const plan = payoffPlan(debts, 10000)
        expect(plan.withPlan.months).toBeLessThan(plan.minimumsOnly.months)
        expect(plan.withPlan.interest).toBeLessThan(plan.minimumsOnly.interest)
        expect(plan.interestSaved).toBeCloseTo(plan.minimumsOnly.interest - plan.withPlan.interest, 1)
    })

    test('with no extra money the plan still helps, because freed payments pass on', () => {
        const plan = payoffPlan(debts, 0)
        expect(plan.interestSaved).toBeGreaterThan(0)
    })

    test('putting the top-rate debt first saves at least as much as any other first', () => {
        const plan = payoffPlan(debts, 10000)
        const saved = plan.order.map((o) => o.savedIfFirst)
        expect(saved[0]).toBe(Math.max(...saved))
        expect(saved[0]).toBeCloseTo(plan.interestSaved, 1)
    })

    test('paying another debt first costs extra interest compared with the best order, and the best costs nothing', () => {
        const plan = payoffPlan(debts, 10000)
        expect(plan.order[0].costIfFirst).toBe(0)
        const personal = plan.order.find((o) => o.name === 'Personal loan')
        expect(personal.costIfFirst).toBeGreaterThan(0)
        expect(personal.costIfFirst).toBeCloseTo(plan.order[0].savedIfFirst - personal.savedIfFirst, 1)
    })

    test('a minimum that never covers the interest is not reported as cleared', () => {
        const stuck = [{ name: 'Card', kind: 'Credit card', balance: 100000, apr: 40, minPayment: 1000 }]
        const plan = payoffPlan(stuck, 0)
        expect(plan.minimumsOnly.months).toBeNull()
        expect(plan.order[0].clearedInMonths).toBeNull()
    })

    test('no debts means no plan', () => {
        expect(payoffPlan([], 5000)).toBeNull()
    })
})
