import { jest, describe, test, expect, afterEach } from '@jest/globals'
import dayjs from 'dayjs'
import databaseService from '../src/service/databaseService.js'
import outlookService from '../src/service/outlookService.js'
import accountModel from '../src/model/accountModel.js'
import formalLoanModel from '../src/model/formalLoanModel.js'
import netWorthSnapshotModel from '../src/model/netWorthSnapshotModel.js'
import transactionModel from '../src/model/transactionModel.js'
import { factsFor, buildPrompt, readReply, canUseNetWorthAi } from '../src/service/netWorthAiService.js'

afterEach(() => jest.restoreAllMocks())

const overviewOf = (netWorth, over = {}) => ({
    netWorth,
    totalAssets: 1875000,
    totalLiabilities: 476700,
    liquidAssets: 245000,
    investments: 680000,
    physicalAssets: 950000,
    receivables: 37500,
    overdrawn: 6500,
    breakdown: { formalLoans: 420000, creditCardDebt: 38200, informalDebt: 12000 },
    ...over
})

const setUp = ({ nw = 1435800, goal = 10, history, accounts = [], loans = [], saved = [], settings = {}, assets = [] } = {}) => {
    jest.spyOn(databaseService, 'getNetWorthOverview').mockResolvedValue(overviewOf(nw))
    jest.spyOn(databaseService, 'getNetWorthHistory').mockResolvedValue(
        history || [
            { date: dayjs().subtract(1, 'year').format('YYYY-MM-DD'), netWorth: 1341900 },
            { date: new Date().toISOString(), netWorth: nw }
        ]
    )
    jest.spyOn(databaseService, 'getSettingsByUserId').mockResolvedValue({ growthGoalPct: goal, targetAmount: null, targetDate: null, ...settings })
    jest.spyOn(formalLoanModel, 'findAll').mockResolvedValue(loans)
    jest.spyOn(accountModel, 'findByUserId').mockResolvedValue(accounts)
    jest.spyOn(netWorthSnapshotModel, 'findByUser').mockResolvedValue(saved)
    jest.spyOn(databaseService, 'getAssetsByUserId').mockResolvedValue(assets)
    jest.spyOn(transactionModel, 'getReportSummary').mockResolvedValue({ income: '0', expense: '0' })
}
const monthStart = (back) => dayjs().subtract(back, 'month').startOf('month').format('YYYY-MM-DD')
const snap = (month, netWorth, parts = {}) => ({ month, netWorth, liquidAssets: 0, investments: 0, physicalAssets: 0, receivables: 0, formalLoans: 0, creditCardDebt: 0, overdrawn: 0, informalDebt: 0, ...parts })

describe('outlook', () => {
    test('puts the real pace beside the goal and says how far behind', async () => {
        setUp()
        const o = await outlookService.getOutlook(1)

        expect(o.pace.status).toBe('ready')
        expect(o.pace.pct).toBeCloseTo(7, 0)
        expect(o.goalCheck.pointsBehind).toBeCloseTo(3, 0)
        expect(o.goalCheck.short).toBeGreaterThan(0)
        expect(o.projections.map((p) => p.years)).toEqual([5, 10, 15])
        expect(o.series).toHaveLength(16)
        expect(o.series[0]).toEqual({ year: 0, goal: 1435800, pace: 1435800 })
        expect(o.series[10].goal).toBe(o.projections[1].goal)
        expect(o.projections[1].goal).toBeGreaterThan(o.projections[1].pace)
        expect(o.projections[1].gap).toBeCloseTo(o.projections[1].goal - o.projections[1].pace, 1)
    })

    test('without enough history there is no pace and no guess from it, but the goal still projects', async () => {
        setUp({ history: [{ date: new Date().toISOString(), netWorth: 1435800 }] })
        const o = await outlookService.getOutlook(1)

        expect(o.pace.status).toBe('collecting')
        expect(o.goalCheck).toBeNull()
        expect(o.projections[0].pace).toBeNull()
        expect(o.projections[0].goal).not.toBeNull()
    })

    test('a net worth at or below zero is never projected', async () => {
        setUp({ nw: -50000, history: [{ date: new Date().toISOString(), netWorth: -50000 }] })
        const o = await outlookService.getOutlook(1)

        expect(o.notPositive).toBe(true)
        expect(o.projections).toBeNull()
        expect(o.milestones.every((m) => m.goalMonths === null && m.paceMonths === null)).toBe(true)
    })

    test('with no goal set the goal columns are empty', async () => {
        setUp({ goal: null })
        const o = await outlookService.getOutlook(1)

        expect(o.goal).toEqual({ pct: null, targetAmount: null, targetDate: null })
        expect(o.goalPct).toBeNull()
        expect(o.projections[0].goal).toBeNull()
        expect(o.goalCheck).toBeNull()
    })

    test('milestones skip what you have already passed', async () => {
        setUp({ nw: 3000000 })
        const o = await outlookService.getOutlook(1)

        expect(o.milestones.map((m) => m.amount)).toEqual([5000000, 10000000])
    })

    test('a target date turns into the shortfall, the saving it takes and the growth it takes', async () => {
        setUp({ settings: { targetAmount: 5000000, targetDate: dayjs().add(9, 'year').format('YYYY-MM-DD') } })
        const o = await outlookService.getOutlook(1)

        expect(o.target.returnPct).toBe(10)
        expect(o.target.saving).toBe(0)
        expect(o.target.short).toBeGreaterThan(0)
        expect(o.target.monthlyNeeded).toBeGreaterThan(0)
        expect(o.target.returnNeeded).toBeGreaterThan(10)
    })

    test('what is put aside each month and the growth typed in change the result; only investments and gold grow', async () => {
        setUp({
            nw: 1000000,
            settings: { targetAmount: 5000000, targetDate: dayjs().add(10, 'year').format('YYYY-MM-DD') },
            assets: [{ type: 'GOLD', currentValue: '200000' }, { type: 'VEHICLE', currentValue: '300000' }]
        })
        const base = await outlookService.getOutlook(1, 0, { saving: 0, returnPct: 0 })
        // with no growth, nothing grows: the vehicle and everything else stay as they are
        expect(base.target.have).toBe(1000000)
        const saved = await outlookService.getOutlook(1, 0, { saving: 10000, returnPct: 0 })
        expect(saved.target.have).toBe(1000000 + 10000 * 119)
        const grown = await outlookService.getOutlook(1, 0, { saving: 0, returnPct: 10 })
        expect(grown.target.have).toBeGreaterThan(1000000)
        // putting aside the amount it says it takes lands on the target
        const need = grown.target.monthlyNeeded
        const reached = await outlookService.getOutlook(1, 0, { saving: need, returnPct: 10 })
        expect(Math.abs(reached.target.have - 5000000)).toBeLessThan(5)
    })

    test('a target the growth alone can never reach says so with no figure', async () => {
        setUp({ nw: 100000, settings: { targetAmount: 70000000, targetDate: dayjs().add(1, 'year').format('YYYY-MM-DD') } })
        const o = await outlookService.getOutlook(1)
        expect(o.target.returnNeeded).toBeNull()
        expect(o.target.monthlyNeeded).toBeGreaterThan(0)
    })

    test('what changed is last month from its first day to the next, with debts counted the right way round', async () => {
        setUp({
            saved: [
                snap(monthStart(1), 1418900, { liquidAssets: 237000, investments: 673100, physicalAssets: 954000, receivables: 37500, formalLoans: 420000, creditCardDebt: 44200, overdrawn: 6500, informalDebt: 12000 }),
                snap(monthStart(0), 1435800, { liquidAssets: 245000, investments: 680000, physicalAssets: 950000, receivables: 37500, formalLoans: 420000, creditCardDebt: 38200, overdrawn: 6500, informalDebt: 12000 })
            ]
        })
        const o = await outlookService.getOutlook(1)

        expect(o.changes.month).toBe(monthStart(1))
        expect(o.changes.total).toBe(16900)
        const by = Object.fromEntries(o.changes.rows.map((r) => [r.key, r.change]))
        expect(by.investments).toBe(6900)
        expect(by.physicalAssets).toBe(-4000)
        expect(by.creditCardDebt).toBe(6000) // owing 6,000 less helps
        expect(by.liquidAssets).toBe(8000)
        expect(by.receivables).toBeUndefined() // unchanged parts are left out
        // the parts add up to the whole change
        expect(o.changes.rows.reduce((s, r) => s + r.change, 0)).toBe(o.changes.total)
    })

    test('with only one of the two months saved there is no what-changed, rather than a made-up one', async () => {
        setUp({ saved: [snap(monthStart(1), 1418900)] })
        expect((await outlookService.getOutlook(1)).changes).toBeNull()
    })

    test('debts are loans at their own rate and cards at the assumed one, flagged as assumed', async () => {
        setUp({
            loans: [{ bankName: 'SBI', loanType: 'PERSONAL', outstandingBalance: 160000, interestRate: 14, emiAmount: 9000 }],
            accounts: [{ name: 'HDFC', type: 'CREDIT_CARD', balance: -24200 }, { name: 'Savings', type: 'BANK', balance: 5000 }]
        })
        const o = await outlookService.getOutlook(1, 10000)

        expect(o.debtPlan.order.map((d) => d.name)).toEqual(['HDFC', 'SBI'])
        expect(o.debtPlan.order.map((d) => d.assumed)).toEqual([true, false])
        expect(o.debtPlan.extra).toBe(10000)
        expect(o.assumptions.cardApr).toBe(40)
    })

    test('the extra monthly amount is kept to a sane range', async () => {
        setUp({ loans: [{ bankName: 'SBI', outstandingBalance: 100000, interestRate: 10, emiAmount: 5000 }] })

        expect((await outlookService.getOutlook(1, -500)).debtPlan.extra).toBe(0)
        expect((await outlookService.getOutlook(1, 'abc')).debtPlan.extra).toBe(0)
    })

    test('investments under what was put in, a falling net worth and overspending are flagged', async () => {
        setUp({
            accounts: [{ name: 'Fund', type: 'INVESTMENT', balance: 87600, investedAmount: 100000 }],
            saved: [snap(monthStart(0), 1500000)]
        })
        transactionModel.getReportSummary.mockResolvedValue({ income: '50000.00', expense: '58200.00' })
        const o = await outlookService.getOutlook(1)

        expect(o.watch.map((w) => w.key)).toEqual(['investments-below', 'net-worth-fell', 'spent-more-than-earned'])
        expect(o.watch[0].amount).toBe(12400)
        expect(o.watch[2].amount).toBe(8200)
    })

    test('spending is not flagged when no income was recorded, since the month may simply be unlogged', async () => {
        setUp()
        transactionModel.getReportSummary.mockResolvedValue({ income: null, expense: '9000.00' })
        expect((await outlookService.getOutlook(1)).watch).toEqual([])
    })
})

describe('what the AI is told', () => {
    test('totals and debts by kind and rate, but no names of people, accounts or loans', async () => {
        setUp({
            loans: [{ bankName: 'SecretBank', outstandingBalance: 160000, interestRate: 14, emiAmount: 9000 }],
            accounts: [{ name: 'MyHDFC Regalia', type: 'CREDIT_CARD', balance: -24200 }]
        })
        const outlook = await outlookService.getOutlook(1)
        const prompt = buildPrompt(factsFor(outlook, overviewOf(1435800)), 'en')

        expect(prompt).toContain('1435800')
        expect(prompt).not.toContain('SecretBank')
        expect(prompt).not.toContain('MyHDFC')
        expect(prompt).not.toContain('Regalia')
    })

    test('the amounts are in the person\'s own currency, not rupees by default', () => {
        const usd = buildPrompt({}, 'en', 'USD')
        expect(usd).toContain('USD')
        expect(usd).not.toMatch(/rupee|India/i)
        expect(buildPrompt({}, 'en')).toContain('INR')
    })

    test('the reply is read as a summary and three tips, even when wrapped in words or fences', () => {
        const json = readReply('Sure!\n```json\n{"summary":"You are behind","tips":[{"title":"A","body":"a"},{"title":"B","body":"b"},{"title":"C","body":"c"},{"title":"D","body":"d"}]}\n```')
        expect(json.summary).toBe('You are behind')
        expect(json.tips.map((t) => t.title)).toEqual(['A', 'B', 'C'])
    })

    test('a model that thinks aloud first still gives its final answer, not the template it mentioned', () => {
        const reply = 'Format: {"summary": "...", "tips": [{"title": "...", "body": "..."}]}\nThinking about {cards}...\n{"summary":"Real answer","tips":[{"title":"Cards","body":"Pay them first"}]}'
        expect(readReply(reply)).toEqual({ summary: 'Real answer', tips: [{ title: 'Cards', body: 'Pay them first' }] })
    })

    test('a reply that is not the expected JSON is dropped, never shown raw', () => {
        expect(readReply('Self-Correction: let me think about the cards first...')).toBeNull()
        expect(readReply('{"summary":"x"}')).toBeNull() // no tips
        expect(readReply('{ not json }')).toBeNull()
    })

    test('everyone may use it for now', () => {
        expect(canUseNetWorthAi({ role: 'user' })).toBe(true)
    })
})
