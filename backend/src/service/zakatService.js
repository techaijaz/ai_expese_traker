import dayjs from 'dayjs'
import databaseService from './databaseService.js'
import accountModel from '../model/accountModel.js'
import assetModel from '../model/assetModel.js'
import partyModel from '../model/partyModel.js'
import zakatModel from '../model/zakatModel.js'
import { nisabOf, zakatOn, zakatDates, countedByDefault, SILVER_NISAB_GRAMS, GOLD_NISAB_GRAMS } from '../util/zakatUtils.js'

const n = (v) => Number(v) || 0

/** Everything that could be zakatable, with whether the person's rules count it. */
const itemsOf = (accounts, assets, parties, counted) => {
    const list = []
    const add = (kind, id, name, type, value) => {
        if (value <= 0) return
        const key = `${kind}:${id}`
        list.push({ key, kind, name, type, value, counted: counted[key] ?? countedByDefault(kind, type) })
    }
    accounts.forEach((a) => add('account', a.publicId, a.name, a.type, n(a.balance)))
    assets.forEach((a) => add('asset', a.publicId, a.name, a.type, n(a.currentValue)))
    // money that will not come back (NPA) is not wealth
    parties.forEach((p) => add('party', p.publicId, p.name, 'RECEIVABLE', p.isNpa ? 0 : n(p.netDebt)))
    return list
}

const zakatService = {
    getZakat: async (userId, today = dayjs().format('YYYY-MM-DD')) => {
        const rules = await zakatModel.getRules(userId)
        const [overview, accounts, assets, parties, payments] = await Promise.all([
            databaseService.getNetWorthOverview(userId),
            accountModel.findByUserId(userId),
            assetModel.findAll(userId),
            partyModel.findByUserId(userId),
            zakatModel.findPayments(userId)
        ])
        const items = itemsOf(accounts, assets, parties, rules.counted)
        const wealth = items.filter((i) => i.counted).reduce((s, i) => s + i.value, 0)

        const b = overview.breakdown
        let loans = b.formalLoans
        if (rules.debtMode === 'dues') loans = await zakatModel.instalmentsDueBy(userId, today)
        else if (rules.debtMode === 'dues_year') loans = await zakatModel.instalmentsDueBy(userId, dayjs(today).add(12, 'month').format('YYYY-MM-DD'))
        const debts = { cards: b.creditCardDebt, overdrawn: b.overdrawn, informal: b.informalDebt, loans }
        const totalDebts = debts.cards + debts.overdrawn + debts.informal + debts.loans
        const net = wealth - totalDebts

        const nisab = nisabOf(rules.nisabBasis, rules.silverPrice, rules.goldPrice)
        const dates = zakatDates(today, rules.hijriMonth, rules.hijriDay)
        const year = payments.map((p) => ({ ...p, thisYear: p.forHijriYear === dates.hijri.year }))
        const given = year.filter((p) => p.thisYear).reduce((s, p) => s + p.amount, 0)
        // Paying zakat took money out of the accounts, so it is put back: giving some must not lower what is due
        const base = net + given
        const { due, zakat } = zakatOn(base, nisab)

        return {
            rules: { ...rules, counted: undefined },
            nisab,
            nisabGrams: rules.nisabBasis === 'gold' ? GOLD_NISAB_GRAMS : SILVER_NISAB_GRAMS,
            items,
            wealth,
            debts: { ...debts, total: totalDebts },
            net,
            base,
            due,
            zakat,
            zakatDate: dates,
            payments: year,
            given,
            remaining: due ? Math.max(Math.round((zakat - given) * 100) / 100, 0) : 0
        }
    },
    saveRules: (userId, patch) => zakatModel.saveRules(userId, patch),
    /** `forYear` is 'this' (the coming zakat date) or 'last' (the one before it); it is kept as a Hijri year. */
    addPayment: async (userId, { forYear = 'this', ...body }, today = dayjs().format('YYYY-MM-DD')) => {
        const rules = await zakatModel.getRules(userId)
        const { hijri } = zakatDates(today, rules.hijriMonth, rules.hijriDay)
        return databaseService.recordZakatPayment(userId, { ...body, forHijriYear: forYear === 'last' ? hijri.year - 1 : hijri.year })
    },
    deletePayment: (userId, id) => databaseService.removeZakatPayment(userId, id)
}

export default zakatService
