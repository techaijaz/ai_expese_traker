import dayjs from 'dayjs'
import databaseService from './databaseService.js'
import accountModel from '../model/accountModel.js'
import formalLoanModel from '../model/formalLoanModel.js'
import netWorthSnapshotModel from '../model/netWorthSnapshotModel.js'
import transactionModel from '../model/transactionModel.js'
import { realPace, project, inTodaysMoney, monthsToReach, planValue, savingNeeded, returnNeeded, cardAsDebt, payoffPlan, CARD_APR, CARD_MIN_PCT, CARD_MIN_FLOOR, INFLATION_PCT } from '../util/outlookUtils.js'

const YEARS = [5, 10, 15]
const MILESTONES = [2500000, 5000000, 10000000]
const num = (v) => Number(v) || 0
const clamp = (v, lo, hi) => Math.min(Math.max(num(v), lo), hi)
// The starting yearly growth for investments and gold in the target plan, until the person types their own
export const DEFAULT_RETURN_PCT = 10

// What each part of net worth does to it: more of what you own helps, more of what you owe hurts.
const PARTS = [
    { key: 'liquidAssets', label: 'Money in accounts', sign: 1 },
    { key: 'investments', label: 'Investments', sign: 1 },
    { key: 'physicalAssets', label: 'Things you own', sign: 1 },
    { key: 'receivables', label: 'Money others owe you', sign: 1 },
    { key: 'formalLoans', label: 'Bank loans', sign: -1 },
    { key: 'creditCardDebt', label: 'Credit cards', sign: -1 },
    { key: 'overdrawn', label: 'Overdrawn accounts', sign: -1 },
    { key: 'informalDebt', label: 'Money you owe people', sign: -1 }
]

const outlookService = {
    /**
     * Everything the outlook sections show. All of it is worked out from real figures,
     * but what happens next is a guess, and the page says so.
     * `extra` is the money a month the person could add to paying off debts.
     */
    getOutlook: async (userId, extra = 0, targetPlan = {}) => {
        const extraPay = Math.min(Math.max(num(extra), 0), 1e8)
        const saving = clamp(targetPlan.saving, 0, 1e8)
        const returnPct = targetPlan.returnPct == null || targetPlan.returnPct === '' ? DEFAULT_RETURN_PCT : clamp(targetPlan.returnPct, 0, 100)
        const lastMonth = dayjs().subtract(1, 'month').startOf('month')
        const [overview, history, settings, loans, accounts, saved, lastMonthTotals, assets] = await Promise.all([
            databaseService.getNetWorthOverview(userId),
            databaseService.getNetWorthHistory(userId),
            databaseService.getSettingsByUserId(userId),
            formalLoanModel.findAll(userId),
            accountModel.findByUserId(userId),
            netWorthSnapshotModel.findByUser(userId, 3),
            transactionModel.getReportSummary(userId, lastMonth.format('YYYY-MM-DD'), lastMonth.endOf('month').format('YYYY-MM-DD')),
            databaseService.getAssetsByUserId(userId)
        ])
        const nw = overview.netWorth
        const goalPct = settings?.growthGoalPct ?? null
        const pace = realPace(history)
        const paceOk = pace.status === 'ready'
        const thisMonth = dayjs().startOf('month').format('YYYY-MM-DD')

        // Net worth is at or below zero: a growth percentage means nothing, so no guesses are made.
        const projections =
            nw > 0
                ? YEARS.map((years) => {
                      const goal = goalPct == null ? null : project(nw, goalPct, years)
                      const atPace = paceOk ? project(nw, pace.pct, years) : null
                      return {
                          years,
                          goal,
                          pace: atPace,
                          gap: goal != null && atPace != null ? Math.round((goal - atPace) * 100) / 100 : null,
                          goalToday: inTodaysMoney(goal, years),
                          paceToday: inTodaysMoney(atPace, years)
                      }
                  })
                : null

        // The yearly line for the chart, today to 15 years on
        const series =
            nw > 0
                ? Array.from({ length: 16 }, (_, year) => ({ year, goal: goalPct == null ? null : project(nw, goalPct, year), pace: paceOk ? project(nw, pace.pct, year) : null }))
                : null

        let goalCheck = null
        if (paceOk && goalPct != null && pace.from > 0) {
            const shouldBe = Math.round(pace.from * Math.pow(1 + goalPct / 100, pace.months / 12) * 100) / 100
            goalCheck = { from: pace.from, months: pace.months, shouldBe, short: Math.round((shouldBe - nw) * 100) / 100, pointsBehind: Math.round((goalPct - pace.pct) * 100) / 100 }
        }

        const milestones = MILESTONES.filter((amount) => amount > nw).map((amount) => ({
            amount,
            goalMonths: goalPct == null ? null : monthsToReach(nw, amount, goalPct),
            paceMonths: paceOk ? monthsToReach(nw, amount, pace.pct) : null
        }))

        // Only what can grow is grown: investments and gold or silver. Vehicles, property, cash and loans stay as they stand.
        let target = null
        if (settings?.targetAmount > 0 && settings.targetDate) {
            const months = dayjs(settings.targetDate).diff(dayjs(), 'month')
            if (months > 0) {
                const gold = assets.filter((a) => a.type === 'GOLD' || a.type === 'SILVER').reduce((sum, a) => sum + num(a.currentValue), 0)
                const investable = num(overview.investments) + gold
                const other = nw - investable
                const have = planValue(other, investable, returnPct, saving, months)
                target = {
                    targetAmount: settings.targetAmount,
                    targetDate: settings.targetDate,
                    months,
                    saving,
                    returnPct,
                    investable,
                    have,
                    short: Math.max(0, Math.round((settings.targetAmount - have) * 100) / 100),
                    monthlyNeeded: savingNeeded(other, investable, returnPct, months, settings.targetAmount),
                    returnNeeded: returnNeeded(other, investable, saving, months, settings.targetAmount)
                }
            }
        }

        // What changed in the last whole month: its figures at the start of this month against the start of last
        const lastMonthKey = lastMonth.format('YYYY-MM-DD')
        const startOfLast = saved.find((s) => s.month === lastMonthKey)
        const startOfThis = saved.find((s) => s.month === thisMonth)
        let changes = null
        if (startOfLast && startOfThis) {
            const rows = PARTS.map((p) => ({ key: p.key, label: p.label, change: Math.round((startOfThis[p.key] - startOfLast[p.key]) * p.sign * 100) / 100 })).filter((r) => r.change !== 0)
            changes = { month: lastMonthKey, total: Math.round((startOfThis.netWorth - startOfLast.netWorth) * 100) / 100, rows }
        }
        // Net worth against where it stood at the start of this month
        const previous = startOfThis
        const debts = [
            ...loans
                .filter((l) => num(l.outstandingBalance) > 0)
                .map((l) => ({ name: l.bankName || l.loanType || 'Loan', kind: 'Loan', balance: num(l.outstandingBalance), apr: num(l.interestRate), minPayment: Math.min(num(l.emiAmount), num(l.outstandingBalance)) })),
            ...accounts.filter((a) => a.type === 'CREDIT_CARD' && num(a.balance) < 0).map((a) => cardAsDebt(a.name, Math.abs(num(a.balance))))
        ]
        const plan = payoffPlan(debts, extraPay)

        const watch = []
        const underwater = accounts.filter((a) => a.type === 'INVESTMENT' && num(a.investedAmount) > num(a.balance))
        if (underwater.length > 0) watch.push({ key: 'investments-below', count: underwater.length, amount: Math.round(underwater.reduce((s, a) => s + num(a.investedAmount) - num(a.balance), 0) * 100) / 100 })
        if (previous && nw < previous.netWorth) watch.push({ key: 'net-worth-fell', amount: Math.round((previous.netWorth - nw) * 100) / 100, since: previous.month })
        const spent = num(lastMonthTotals?.expense)
        const earned = num(lastMonthTotals?.income)
        if (spent > earned && earned > 0) watch.push({ key: 'spent-more-than-earned', amount: Math.round((spent - earned) * 100) / 100, month: lastMonthKey })

        return {
            netWorth: nw,
            goalPct,
            goal: { pct: goalPct, targetAmount: settings?.targetAmount ?? null, targetDate: settings?.targetDate ?? null },
            pace,
            goalCheck,
            projections,
            series,
            notPositive: !(nw > 0),
            inflationPct: INFLATION_PCT,
            milestones,
            target,
            changes,
            debtPlan: plan && { ...plan, order: plan.order.map((o) => ({ ...o, assumed: o.kind === 'Credit card' })) },
            assumptions: { cardApr: CARD_APR, cardMinPct: CARD_MIN_PCT, cardMinFloor: CARD_MIN_FLOOR },
            watch
        }
    }
}

export default outlookService
