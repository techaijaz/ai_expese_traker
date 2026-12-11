import dayjs from 'dayjs'

const money = (n) => Math.round(n * 100) / 100

/** Monthly EMI for a loan; `annualRate` is a percentage such as 10.5. */
export const calculateEMI = (principal, annualRate, tenureMonths) => {
    const p = Number(principal)
    const n = Number(tenureMonths)
    const r = Number(annualRate) / 1200
    if (!r) return money(p / n)
    return money((p * r * (1 + r) ** n) / ((1 + r) ** n - 1))
}

/** Due date of installment `no`, counted from the first EMI so the 31st stays each month's last day. */
export const dueDateOf = (firstDue, no) => dayjs(firstDue).add(no - 1, 'month').format('YYYY-MM-DD')

/**
 * Installments paying `balance` off at `emi` a month, numbered from `fromNo`. With `count` the
 * last one is number `count`; without, they run until the balance is gone. The last installment
 * takes exactly what is left, so the loan ends at zero, not a few paise either side.
 */
const buildSchedule = ({ balance, annualRate, emi, firstDue, fromNo = 1, count = Infinity }) => {
    const r = Number(annualRate || 0) / 1200
    const rows = []
    let left = money(Number(balance))
    // ponytail: 1200 rows (100 years) stops an EMI that never covers the interest
    for (let no = fromNo; left > 0 && rows.length < Math.min(count, 1200); no++) {
        const interest = money(left * r)
        const last = rows.length === count - 1 || money(emi - interest) >= left
        const principal = last ? left : money(emi - interest)
        left = money(left - principal)
        rows.push({
            installmentNo: no,
            dueDate: dueDateOf(firstDue, no),
            emiAmount: money(principal + interest),
            principalComponent: principal,
            interestComponent: interest,
            remainingBalance: left,
            status: 'PENDING'
        })
    }
    return rows
}

export const generateAmortizationSchedule = (principal, annualRate, tenureMonths, firstDue) =>
    buildSchedule({ balance: principal, annualRate, emi: calculateEMI(principal, annualRate, tenureMonths), firstDue, count: Number(tenureMonths) })

/** What is left after a prepayment, at the same EMI, so the loan ends sooner. */
export const recalculateScheduleAfterPrepayment = (remainingPrincipal, annualRate, monthlyEMI, firstDue, fromNo) =>
    buildSchedule({ balance: remainingPrincipal, annualRate, emi: Number(monthlyEMI), firstDue, fromNo })

export default {
    calculateEMI,
    dueDateOf,
    generateAmortizationSchedule,
    recalculateScheduleAfterPrepayment
}
