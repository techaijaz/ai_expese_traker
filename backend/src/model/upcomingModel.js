import dayjs from 'dayjs'
import pool from '../config/database.js'

const DAYS_AHEAD = 30

// Next time a card's due day comes round; short months end on their last day.
const nextDueDate = (today, dueDay) => {
    const inMonth = (month) => month.date(Math.min(dueDay, month.daysInMonth()))
    const due = inMonth(today)
    return due.isBefore(today, 'day') ? inMonth(today.startOf('month').add(1, 'month')) : due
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
            `SELECT publicId, name, balance, dueDay FROM accounts
              WHERE userId = ? AND type = 'CREDIT_CARD' AND isDeleted = 0 AND balance < 0 AND dueDay IS NOT NULL`,
            [userId]
        )

        const cardDues = cards.map((card) => ({
            title: `${card.name} bill`,
            amount: -card.balance,
            dueDate: nextDueDate(dayjs(today), card.dueDay).format('YYYY-MM-DD'),
            kind: 'card',
            id: card.publicId
        }))

        return [...due, ...cardDues]
            .map((d) => ({ ...d, amount: Number(d.amount) }))
            .filter((d) => d.dueDate <= until)
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    }
}

export default upcomingModel
