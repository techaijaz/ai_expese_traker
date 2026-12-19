import dayjs from 'dayjs'

// A day of the month; short months end on their last day.
const onDay = (month, day) => month.date(Math.min(day, month.daysInMonth()))

/** The next time a card's due day comes round. */
export const nextDueDate = (today, dueDay) => {
    const due = onDay(today, dueDay)
    return due.isBefore(today, 'day') ? onDay(today.startOf('month').add(1, 'month'), dueDay) : due
}

/** The latest statement day that has come, today included. */
export const latestStatement = (today, statementDay) => {
    const inMonth = onDay(today.startOf('month'), statementDay)
    return inMonth.isAfter(today, 'day') ? onDay(today.startOf('month').subtract(1, 'month'), statementDay) : inMonth
}

/** When the bill of a statement falls due: the first due day after it. It can already be past. */
export const dueAfter = (statement, dueDay) => {
    const inMonth = onDay(statement.startOf('month'), dueDay)
    return inMonth.isAfter(statement, 'day') ? inMonth : onDay(statement.startOf('month').add(1, 'month'), dueDay)
}

/** The statement a typed-in bill belongs to, as YYYY-MM-DD. */
export const currentStatement = (today, statementDay) => latestStatement(dayjs(today), statementDay).format('YYYY-MM-DD')

export default { nextDueDate, latestStatement, dueAfter, currentStatement }
