// Card logic of the Dashboard, ported from the web (frontend/src/features/dashboard and utils/dashboardMath.js) with Date instead of dayjs.
import { formatAmount, formatDate, parseDate } from './format.js'
import { cameIn } from './transactionsLogic.js'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const round = (n) => Math.round(n * 100) / 100
const sum = (list, key) => list.reduce((total, item) => total + (Number(item[key]) || 0), 0)
const pad = (n) => String(n).padStart(2, '0')
const daysInMonth = (now) => new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()

export function daysUntil(dueDate, now = new Date()) {
  const due = parseDate(String(dueDate).slice(0, 10))
  return Math.round((Date.UTC(due.getFullYear(), due.getMonth(), due.getDate()) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5)
}

export function dueWhen(days) {
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} late`
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  return `in ${days} days`
}

export const dueTone = (days) => (days < 0 ? 'late' : days <= 7 ? 'soon' : 'later')

// Money that can be spent now: banks, cash and wallets, less card dues and the bills still due this month.
export function safeToSpend(accounts, upcoming, now = new Date()) {
  const open = accounts.filter((a) => !a.isDeleted)
  const money = sum(open.filter((a) => ['BANK', 'CASH', 'WALLET'].includes(a.type)), 'balance')
  const cards = -sum(open.filter((a) => a.type === 'CREDIT_CARD' && Number(a.balance) < 0), 'balance') || 0
  const monthEnd = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(daysInMonth(now))}`
  const bills = sum(upcoming.filter((d) => d.kind !== 'card' && d.dueDate <= monthEnd), 'amount')
  const safe = round(money - cards - bills)
  const daysLeft = Math.max(1, daysInMonth(now) - now.getDate())
  return { money: round(money), cards: round(cards), bills: round(bills), safe, daysLeft, perDay: safe > 0 ? Math.floor(safe / daysLeft) : 0 }
}

export function netWorthLines(overview, upcoming, now = new Date()) {
  const o = overview || {}
  const b = o.breakdown || {}
  const net = Number(o.netWorth) || 0
  const cardBills = (Array.isArray(upcoming) ? upcoming : []).filter((p) => p.kind === 'card')
  const cardDue = cardBills.reduce((total, p) => total + p.amount, 0)
  const last = cardBills.length ? parseDate(String(cardBills[cardBills.length - 1].dueDate).slice(0, 10)) : null
  const hint = cardDue > 0 && last ? `${formatAmount(cardDue, 0)} to pay by ${last.getDate()} ${MONTHS[last.getMonth()]}` : null
  const line = ([label, h, value]) => ({ label, hint: h, value })
  const positive = ([, , value]) => value > 0
  return {
    net,
    tag: net > 0 ? 'Positive' : net < 0 ? 'Negative' : null,
    plus: [['Banks and cash', null, o.liquidAssets], ['Investments', null, o.investments], ['Gold, silver and other things', null, o.physicalAssets], ['To receive from people', null, o.receivables]].filter(positive).map(line),
    minus: [['Credit card dues', hint, b.creditCardDebt], ['Bank loans', null, b.formalLoans], ['Overdrawn accounts', null, o.overdrawn], ['To pay back to people', null, b.informalDebt]].filter(positive).map(line)
  }
}

export function periodRows(overview) {
  const { currentMonth: now = {}, previousMonth: before } = overview || {}
  const change = (key) => {
    if (!before || (!before.income && !before.expense)) return 'Nothing to compare with'
    const diff = (now[key] || 0) - (before[key] || 0)
    if (!diff) return 'Same as before'
    return `${formatAmount(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than before`
  }
  const saved = now.income > 0 ? `${Math.round(((now.savings || 0) / now.income) * 100)}% of money in` : 'Money in minus money out'
  return [
    { label: 'Money in', value: now.income || 0, mark: 'ArrowDown', tone: 'in', note: change('income') },
    { label: 'Money out', value: now.expense || 0, mark: 'ArrowUp', tone: 'out', note: change('expense') },
    { label: 'Saved', value: now.savings || 0, mark: 'Equal', tone: 'saved', note: saved }
  ]
}

// Days left in the month, today included, so the app and the web say the same
export const daysLeftIn = (day) => new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate() - day.getDate() + 1

export function budgetRing(b, daysLeft) {
  const spent = Number(b.spentAmount) || 0
  const limit = Number(b.budgetAmount) || 0
  // the server's own percent and over, so the page, the chat and this agree
  const over = b.over ?? spent > limit
  const percent = b.percent ?? (limit > 0 ? Math.round((spent / limit) * 100) : 0)
  return {
    name: b.categoryName || 'Unknown',
    percent,
    over,
    color: over ? 'red' : percent >= 80 ? 'amber' : 'accent',
    note: over ? `${formatAmount(spent - limit)} over` : `${formatAmount(Math.floor((limit - spent) / daysLeft))} a day left`
  }
}

export function categoryRows(categories) {
  const all = categories.map((c) => ({ name: c.categoryName, value: Number(c.totalAmount) || 0 }))
  const total = all.reduce((t, c) => t + c.value, 0)
  if (total <= 0) return []
  const rest = all.slice(4).reduce((t, c) => t + c.value, 0)
  return (rest > 0 ? [...all.slice(0, 4), { name: 'Other', value: rest }] : all.slice(0, 4)).map((r) => ({ ...r, share: Math.round((r.value / total) * 100) }))
}

export function recentRow(txn) {
  const type = String(txn.type).toLowerCase()
  const isTransfer = type === 'transfer'
  const isIn = cameIn(txn)
  const date = formatDate(txn.date)
  return {
    title: txn.title,
    sign: isTransfer ? '' : isIn ? '+' : '-',
    isIn,
    isTransfer,
    about: [isTransfer ? 'Transfer' : txn.categoryId?.name, txn.accountId?.name, date].filter(Boolean).join(', ')
  }
}
