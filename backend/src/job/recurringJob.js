import cron from 'node-cron'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc.js'
import timezone from 'dayjs/plugin/timezone.js'
import databaseService from '../service/databaseService.js'
import logger from '../util/logger.js'

dayjs.extend(utc)
dayjs.extend(timezone)

/** Today's date where the person lives; the server's own when their zone is unknown. */
export const todayIn = (zone, now = dayjs()) => {
    try {
        if (zone) return now.tz(zone).format('YYYY-MM-DD')
    } catch {
        // an unknown zone name falls back to the server's day
    }
    return now.format('YYYY-MM-DD')
}

/** Books every date an automatic rule has reached, including days the server was down. */
export const processRecurringTransactions = async () => {
    try {
        // A day ahead of the server, so people east of it are caught on their own morning
        const tasks = await databaseService.findDueRecurring(dayjs().add(1, 'day').format('YYYY-MM-DD'))
        for (const task of tasks) {
            try {
                const today = todayIn(task.timezone)
                while (await databaseService.postDueRecurring(task.id, task.userId, today));
            } catch (err) {
                // Stays due: the Recurring page shows it as not added, with the reason when retried
                logger.error(`[Cron] Could not add recurring ${task.id}: ${err.message}`)
            }
        }
    } catch (error) {
        logger.error('[Cron] Error in recurring job:', error)
    }
}

export const initRecurringJob = () => {
    // Hourly, so each time zone's midnight is reached soon after it passes
    cron.schedule('5 * * * *', processRecurringTransactions)
    logger.info('[Cron] Recurring transaction job initialized (hourly).')

    // Also run once on startup to catch up if server was down
    processRecurringTransactions()
}
