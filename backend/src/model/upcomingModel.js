import dayjs from 'dayjs'
import pool from '../config/database.js'
import { nextDueDate, latestStatement, dueAfter } from '../util/cardBill.js'

const DAYS_AHEAD = 30

const money = (n) => Math.round(n * 100) / 100

/**
 * What a card's latest bill asks for: what was owed on its statement day, less what was paid in since,
 * and when it falls due (possibly already past, when it is still unpaid). A bill the user typed in
 * stands in for the first part, for its own statement only. Refunds and cashbacks credited since are
 * not payments. A card without a statement day owes what it owes, on its next due day.
 */
const billOf = async (card, today, connection) => {
    const owed = -Number(card.balance)
    if (!card.statementDay) return { amount: owed, due: nextDueDate(today, card.dueDay) }

    const statement = latestStatement(today, card.statementDay)
    const due = dueAfter(statement, card.dueDay)
    const day = statement.format('YYYY-MM-DD')

    const id = card.id
    const [[since]] = await connection.query(
        `SELECT
           COALESCE(SUM(CASE WHEN t.accountId = ? THEN
               (CASE WHEN t.type IN ('expense', 'transfer') OR (t.type = 'debt' AND t.debtType = 'LENT') OR (t.type = 'repayment' AND t.debtType = 'REPAY_OUT') THEN -t.amount ELSE t.amount END)
             ELSE t.amount END), 0) AS net,
           COALESCE(SUM(CASE
             WHEN t.type = 'transfer' AND t.targetAccountId = ? THEN t.amount
             WHEN t.accountId = ? AND t.type = 'repayment' AND t.debtType = 'REPAY_IN' THEN t.amount
             WHEN t.accountId = ? AND t.type = 'income' AND (c.name IS NULL OR c.name NOT REGEXP 'refund|cashback|reward|return') THEN t.amount
             ELSE 0 END), 0) AS paid
         FROM transactions t LEFT JOIN categories c ON c.id = t.categoryId
        WHERE t.userId = ? AND t.isDeleted = 0 AND (t.accountId = ? OR t.targetAccountId = ?) AND DATE(t.date) > ?`,
        [id, id, id, id, card.userId, id, id, day]
    )
    const typed = card.lastBillAmount !== null && card.lastBillAmount !== undefined && card.lastBillDate && dayjs(card.lastBillDate).format('YYYY-MM-DD') === day
    const billed = typed ? Number(card.lastBillAmount) : owed + Number(since.net) // what was owed on the statement day
    return { amount: Math.min(owed, Math.max(0, money(billed - Number(since.paid)))), due }
}

const upcomingModel = {
    // Everything the user has to pay: overdue ones and the next 30 days
    findDue: async (userId, today = dayjs().format('YYYY-MM-DD'), connection = pool) => {
        const until = dayjs(today).add(DAYS_AHEAD, 'day').format('YYYY-MM-DD')
        const [due] = await connection.query(
            `SELECT r.title, r.amount, DATE_FORMAT(r.nextDueDate, '%Y-%m-%d') AS dueDate, 'recurring' AS kind, r.publicId AS id, a.name AS accountName
               FROM recurring_transactions r
               LEFT JOIN accounts a ON a.id = r.accountId
              WHERE r.userId = ? AND r.status = 1 AND r.type = 'EXPENSE' AND DATE(r.nextDueDate) <= ?
             UNION ALL
             SELECT CONCAT(fl.bankName, ' EMI'), ls.emiAmount, DATE_FORMAT(ls.dueDate, '%Y-%m-%d'), 'emi', fl.publicId, NULL
               FROM loan_schedules ls
               JOIN formal_loans fl ON fl.id = ls.loanId AND fl.status = 'ACTIVE' AND fl.isDeleted = 0
              WHERE ls.userId = ? AND ls.status = 'PENDING' AND ls.dueDate <= ?`,
            [userId, until, userId, until]
        )
        const [cards] = await connection.query(
            `SELECT id, userId, publicId, name, balance, statementDay, dueDay, lastBillAmount, lastBillDate FROM accounts
              WHERE userId = ? AND type = 'CREDIT_CARD' AND isDeleted = 0 AND balance < 0 AND dueDay IS NOT NULL`,
            [userId]
        )

        const cardDues = []
        for (const card of cards) {
            const bill = await billOf({ ...card, userId }, dayjs(today), connection)
            if (bill.amount > 0) cardDues.push({ title: `${card.name} bill`, amount: bill.amount, dueDate: bill.due.format('YYYY-MM-DD'), kind: 'card', id: card.publicId })
        }

        return [...due, ...cardDues]
            .map((d) => ({ ...d, amount: Number(d.amount) }))
            .filter((d) => d.dueDate <= until)
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    }
}

export default upcomingModel
