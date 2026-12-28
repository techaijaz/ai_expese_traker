import dayjs from 'dayjs'
import databaseService from './databaseService.js'
import accountModel from '../model/accountModel.js'
import formalLoanModel from '../model/formalLoanModel.js'
import netWorthSnapshotModel from '../model/netWorthSnapshotModel.js'
import transactionModel from '../model/transactionModel.js'
import { cardAsDebt, orderDebts, CARD_APR } from '../util/outlookUtils.js'

const num = (v) => Number(v) || 0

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
     * Where the person stands today, from real figures only: what changed last month, the debts in the order to clear them,
     * and what is worth watching. Nothing here looks ahead.
     */
    getOutlook: async (userId) => {
        const lastMonth = dayjs().subtract(1, 'month').startOf('month')
        const [overview, loans, accounts, saved, lastMonthTotals] = await Promise.all([
            databaseService.getNetWorthOverview(userId),
            formalLoanModel.findAll(userId),
            accountModel.findByUserId(userId),
            netWorthSnapshotModel.findByUser(userId, 3),
            transactionModel.getReportSummary(userId, lastMonth.format('YYYY-MM-DD'), lastMonth.endOf('month').format('YYYY-MM-DD'))
        ])
        const nw = overview.netWorth
        const thisMonth = dayjs().startOf('month').format('YYYY-MM-DD')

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
        const debts = orderDebts([
            ...loans.filter((l) => num(l.outstandingBalance) > 0).map((l) => ({ name: l.bankName || l.loanType || 'Loan', kind: 'Loan', balance: num(l.outstandingBalance), apr: num(l.interestRate) })),
            ...accounts.filter((a) => a.type === 'CREDIT_CARD' && num(a.balance) < 0).map((a) => cardAsDebt(a.name, Math.abs(num(a.balance))))
        ])

        const watch = []
        const underwater = accounts.filter((a) => a.type === 'INVESTMENT' && num(a.investedAmount) > num(a.balance))
        if (underwater.length > 0) watch.push({ key: 'investments-below', count: underwater.length, amount: Math.round(underwater.reduce((s, a) => s + num(a.investedAmount) - num(a.balance), 0) * 100) / 100 })
        if (previous && nw < previous.netWorth) watch.push({ key: 'net-worth-fell', amount: Math.round((previous.netWorth - nw) * 100) / 100, since: previous.month })
        const spent = num(lastMonthTotals?.expense)
        const earned = num(lastMonthTotals?.income)
        if (spent > earned && earned > 0) watch.push({ key: 'spent-more-than-earned', amount: Math.round((spent - earned) * 100) / 100, month: lastMonthKey })

        return { netWorth: nw, changes, debts, assumptions: { cardApr: CARD_APR }, watch }
    }
}

export default outlookService
