import dayjs from 'dayjs'

// Credit cards store no interest rate or minimum due, so these are assumed, and the page says so.
export const CARD_APR = 40
export const CARD_MIN_PCT = 5
export const CARD_MIN_FLOOR = 500
export const INFLATION_PCT = 6

const money = (n) => Math.round(n * 100) / 100

/**
 * How fast net worth really grew, as a yearly percentage, from saved months plus today.
 * `points` are { date, netWorth }, oldest first, the last one being today.
 * Returns { status: 'collecting' } until two months of history exist,
 * { status: 'unavailable' } when a growth percentage means nothing (a starting or ending net worth at or below zero).
 */
export const realPace = (points, now = dayjs()) => {
    if (!points || points.length < 2) return { status: 'collecting' }
    const last = points[points.length - 1]
    // The saved month closest to a year ago, within about 13 months; with less history, the oldest one
    const age = (p) => now.diff(dayjs(p.date), 'day')
    const first = points
        .slice(0, -1)
        .filter((p) => age(p) <= 400)
        .sort((a, b) => Math.abs(age(a) - 365) - Math.abs(age(b) - 365))[0]
    if (!first) return { status: 'collecting' }
    const days = dayjs(last.date).diff(dayjs(first.date), 'day')
    if (days < 55) return { status: 'collecting' }
    if (!(first.netWorth > 0) || !(last.netWorth > 0)) return { status: 'unavailable' }
    const pct = (Math.pow(last.netWorth / first.netWorth, 365.25 / days) - 1) * 100
    return { status: 'ready', pct: money(pct), months: Math.round(days / 30.44), from: first.netWorth }
}

/** Net worth after `years` at `ratePct` a year. Null when net worth is not above zero: compounding a debt would make it grow. */
export const project = (netWorth, ratePct, years) => (netWorth > 0 ? money(netWorth * Math.pow(1 + ratePct / 100, years)) : null)

/** What an amount is worth in today's money after `years` of rising prices. */
export const inTodaysMoney = (amount, years, inflationPct = INFLATION_PCT) => (amount == null ? null : money(amount / Math.pow(1 + inflationPct / 100, years)))

/** Whole months until `target`, growing at `ratePct`. 0 when already there, null when it never gets there. */
export const monthsToReach = (netWorth, target, ratePct) => {
    if (netWorth >= target) return 0
    if (!(netWorth > 0) || !(ratePct > 0)) return null
    return Math.ceil((Math.log(target / netWorth) / Math.log(1 + ratePct / 100)) * 12)
}

/** What to put aside every month, on top, to reach `target` in `months`, with everything growing at `ratePct`. */
export const monthlyNeeded = (netWorth, target, ratePct, months) => {
    if (months <= 0) return null
    const grown = Math.max(netWorth, 0) * Math.pow(1 + ratePct / 100, months / 12)
    const gap = target - grown
    if (gap <= 0) return 0
    const i = ratePct / 1200
    return money(i > 0 ? gap / ((Math.pow(1 + i, months) - 1) / i) : gap / months)
}

/** A credit card as a debt, with the assumed rate and minimum. */
export const cardAsDebt = (name, balance) => ({
    name,
    kind: 'Credit card',
    balance,
    apr: CARD_APR,
    minPayment: money(Math.min(balance, Math.max(CARD_MIN_FLOOR, (balance * CARD_MIN_PCT) / 100)))
})

const MAX_MONTHS = 600

/**
 * Pays every debt its minimum each month; `extra` and the payments freed by cleared debts go to `priority` first.
 * With roll off, only the minimums are paid and a cleared debt's payment is not passed on.
 */
const simulate = (debts, priority, extra, roll) => {
    const d = debts.map((x) => ({ ...x, left: x.balance, cleared: null }))
    const pool = debts.reduce((a, x) => a + x.minPayment, 0) + extra
    let interest = 0
    let month = 0
    while (d.some((x) => x.left > 0.5) && month < MAX_MONTHS) {
        month++
        d.forEach((x) => {
            if (x.left > 0) {
                const c = (x.left * x.apr) / 1200
                x.left += c
                interest += c
            }
        })
        let avail = pool
        d.forEach((x) => {
            if (x.left > 0) {
                const p = Math.min(x.minPayment, x.left, avail)
                x.left -= p
                avail -= p
            }
        })
        if (roll) {
            priority.forEach((k) => {
                const x = d[k]
                if (x.left > 0 && avail > 0) {
                    const p = Math.min(x.left, avail)
                    x.left -= p
                    avail -= p
                }
            })
        }
        d.forEach((x) => {
            if (x.left <= 0.5 && x.cleared === null) x.cleared = month
        })
    }
    const finished = d.every((x) => x.left <= 0.5)
    return { interest, months: finished ? month : null, cleared: d.map((x) => x.cleared) }
}

/**
 * The cheapest order to clear debts: highest rate first, freed payments passed on.
 * Compared with paying only the minimums. `savedIfFirst` is the interest saved if that debt alone were put first,
 * and `costIfFirst` is how much more interest that costs than the best order (0 for the best one).
 * A debt whose minimum never covers its interest has `clearedInMonths` null.
 */
export const payoffPlan = (debts, extra = 0) => {
    if (debts.length === 0) return null
    const byRate = debts.map((_, k) => k).sort((a, b) => debts[b].apr - debts[a].apr)
    const minimums = simulate(debts, byRate, 0, false)
    const plan = simulate(debts, byRate, extra, true)
    const saved = byRate.map((k) => money(minimums.interest - simulate(debts, [k, ...byRate.filter((z) => z !== k)], extra, true).interest))
    const best = Math.max(...saved)
    return {
        extra,
        minimumsOnly: { months: minimums.months, interest: money(minimums.interest) },
        withPlan: { months: plan.months, interest: money(plan.interest) },
        interestSaved: money(minimums.interest - plan.interest),
        order: byRate.map((k, step) => ({
            step: step + 1,
            name: debts[k].name,
            kind: debts[k].kind,
            balance: debts[k].balance,
            apr: debts[k].apr,
            minPayment: debts[k].minPayment,
            clearedInMonths: plan.cleared[k],
            savedIfFirst: saved[step],
            costIfFirst: money(best - saved[step])
        }))
    }
}

export default { realPace, project, inTodaysMoney, monthsToReach, monthlyNeeded, cardAsDebt, payoffPlan }
