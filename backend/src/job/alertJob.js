import cron from 'node-cron'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc.js'
import timezone from 'dayjs/plugin/timezone.js'
import notificationModel from '../model/notificationModel.js'
import upcomingModel from '../model/upcomingModel.js'
import settingsModel from '../model/settingsModel.js'
import budgetService from '../service/budgetService.js'
import logger from '../util/logger.js'
import { todayIn } from './recurringJob.js'

dayjs.extend(utc)
dayjs.extend(timezone)

// A bill is announced this many days before it falls due, and every day after until it is paid
const WARN_DAYS = 3
// After this many days overdue the daily alert stops (the bill stays in Pay next)
const STOP_AFTER_DAYS = 30

// Same locale rule as the app: lakh grouping for rupees, western grouping for the rest
const moneyIn = (currency) => {
    const f = new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2 })
    return (n) => f.format(Number(n))
}
const plural = (n) => `${n} day${n === 1 ? '' : 's'}`

const billAlert = (bill, today, rupees) => {
    const days = dayjs(bill.dueDate).diff(dayjs(today), 'day')
    if (days > WARN_DAYS || days < -STOP_AFTER_DAYS) return null
    const when = days < 0 ? `overdue by ${plural(-days)}` : days === 0 ? 'due today' : days === 1 ? 'due tomorrow' : `due in ${days} days`
    return {
        // One a day: a bill that is paid no longer shows up in findDue, so its alerts stop by themselves
        key: `bill:${bill.kind}:${bill.id}:${bill.dueDate}:${today}`,
        title: `${bill.title} ${when}`,
        message: `${rupees(bill.amount)} ${days < 0 ? 'was due' : 'due'} ${dayjs(bill.dueDate).format('D MMM')}`,
        type: days < 0 ? 'ERROR' : 'WARNING'
    }
}

// Budgets are a plain monthly limit with no limit of their own, so everyone is warned at the same point
const BUDGET_WARN_PERCENT = 80

const budgetAlert = (budget, month, rupees) => {
    const threshold = BUDGET_WARN_PERCENT
    const over = budget.spentAmount > budget.budgetAmount // percent is rounded: 99.6% is not yet over
    if (!over && budget.percent < threshold) return null
    return {
        key: `budget:${budget.id}:${month}:${over ? 'over' : 'warn'}`,
        title: over ? `${budget.categoryName} budget crossed` : `${budget.categoryName} budget ${budget.percent}% used`,
        message: over
            ? `${rupees(budget.spentAmount)} spent of ${rupees(budget.budgetAmount)} (${rupees(budget.spentAmount - budget.budgetAmount)} over)`
            : `${rupees(budget.spentAmount)} of ${rupees(budget.budgetAmount)} spent this month`,
        type: over ? 'ERROR' : 'WARNING'
    }
}

/** Bill and budget alerts for one person, counted in their own day and month. */
export const alertUser = async ({ id: userId, timezone: zone }) => {
    const today = todayIn(zone)
    let offset = null
    try {
        if (zone) offset = dayjs().tz(zone).utcOffset()
    } catch {
        // an unknown zone name: the server's own clock
    }

    const settings = await settingsModel.findByUserId(userId)
    const money = moneyIn(settings?.currency || 'INR')
    const bills = await upcomingModel.findDue(userId, today)
    const budgets = await budgetService.getBudgetProgress(userId, offset, null)
    const alerts = [...bills.map((b) => billAlert(b, today, money)), ...budgets.map((b) => budgetAlert(b, today.slice(0, 7), money))]

    for (const alert of alerts.filter(Boolean)) {
        const { key, ...notification } = alert
        await notificationModel.createOnce(key, { userId, ...notification })
    }
}

export const sendAlerts = async () => {
    try {
        for (const user of await notificationModel.recipients()) {
            try {
                await alertUser(user)
            } catch (err) {
                logger.error(`[Cron] Could not send alerts for user ${user.id}: ${err.message}`)
            }
        }
    } catch (error) {
        logger.error('[Cron] Error in alert job:', error)
    }
}

export const initAlertJob = () => {
    // Hourly: each person's day starts at a different hour, and the first hour of it brings the day's alerts
    cron.schedule('15 * * * *', sendAlerts)
    logger.info('[Cron] Alert job initialized (hourly).')
    sendAlerts()
}
