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

const setUp = ({ nw = 1435800, accounts = [], loans = [], saved = [] } = {}) => {
    jest.spyOn(databaseService, 'getNetWorthOverview').mockResolvedValue(overviewOf(nw))
    jest.spyOn(formalLoanModel, 'findAll').mockResolvedValue(loans)
    jest.spyOn(accountModel, 'findByUserId').mockResolvedValue(accounts)
    jest.spyOn(netWorthSnapshotModel, 'findByUser').mockResolvedValue(saved)
    jest.spyOn(transactionModel, 'getReportSummary').mockResolvedValue({ income: '0', expense: '0' })
}
const monthStart = (back) => dayjs().subtract(back, 'month').startOf('month').format('YYYY-MM-DD')
const snap = (month, netWorth, parts = {}) => ({ month, netWorth, liquidAssets: 0, investments: 0, physicalAssets: 0, receivables: 0, formalLoans: 0, creditCardDebt: 0, overdrawn: 0, informalDebt: 0, ...parts })

describe('outlook', () => {
    test('is facts only: no pace, projections, milestones or target', async () => {
        setUp()
        const o = await outlookService.getOutlook(1)

        expect(Object.keys(o).sort()).toEqual(['assumptions', 'changes', 'debts', 'netWorth', 'watch'])
        expect(o.netWorth).toBe(1435800)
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

    test('debts are loans at their own rate and cards at the assumed one, highest rate first, cards flagged as assumed', async () => {
        setUp({
            loans: [
                { bankName: 'SBI', loanType: 'PERSONAL', outstandingBalance: 160000, interestRate: 14, emiAmount: 9000 },
                { bankName: 'Car', loanType: 'AUTO', outstandingBalance: 300000, interestRate: 9, emiAmount: 15000 }
            ],
            accounts: [{ name: 'HDFC', type: 'CREDIT_CARD', balance: -24200 }, { name: 'Savings', type: 'BANK', balance: 5000 }]
        })
        const o = await outlookService.getOutlook(1)

        expect(o.debts.map((d) => d.name)).toEqual(['HDFC', 'SBI', 'Car'])
        expect(o.debts.map((d) => d.assumed)).toEqual([true, false, false])
        expect(o.debts[0]).toEqual({ step: 1, name: 'HDFC', kind: 'Credit card', balance: 24200, apr: 40, assumed: true })
        expect(o.assumptions).toEqual({ cardApr: 40 })
    })

    test('no debts is an empty list', async () => {
        setUp()
        expect((await outlookService.getOutlook(1)).debts).toEqual([])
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

    test('the AI is given today\'s facts only: no pace, and a line telling it not to forecast', async () => {
        setUp({
            accounts: [{ name: 'HDFC', type: 'CREDIT_CARD', balance: -24200 }],
            saved: [snap(monthStart(1), 1418900), snap(monthStart(0), 1435800)]
        })
        const facts = factsFor(await outlookService.getOutlook(1), overviewOf(1435800))

        expect(facts).not.toHaveProperty('realPace')
        expect(facts.debts).toEqual([{ kind: 'Credit card', balance: 24200, ratePctPerYear: 40, rateIsAssumed: true }])
        expect(facts.changeLastMonth).toBe(16900)
        expect(buildPrompt(facts, 'en')).toMatch(/Talk only about today.*do not forecast/i)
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
