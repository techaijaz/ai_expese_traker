import cron from 'node-cron'
import databaseService from '../service/databaseService.js'
import dayjs from 'dayjs'
import logger from '../util/logger.js'
import nextOccurrence from '../util/nextOccurrence.js'

export const processRecurringTransactions = async () => {
    logger.info('[Cron] Checking for recurring transactions...')
    try {
        const today = dayjs().startOf('day').toDate()

        // Find all active recurring transactions that are due
        const recurringTasks = await databaseService.findDueRecurring(today)

        if (recurringTasks.length === 0) {
            logger.info('[Cron] No recurring tasks found.')
            return
        }

        logger.info(`[Cron] Found ${recurringTasks.length} tasks to process.`)

        for (const task of recurringTasks) {
            try {
                if (task.entryType === 'auto') {
                    // Create ledger entry
                    const payload = {
                        userId: task.userId,
                        date: task.nextDueDate,
                        amount: task.amount,
                        categoryId: task.categoryId,
                        accountId: task.accountId,
                        title: `[Auto] ${task.title}`,
                        type: task.type.toLowerCase(),
                        recurringId: task.id
                    }

                    await databaseService.createTransaction(payload)
                    logger.info(`[Cron] Processed auto task: ${task.title} for user ${task.userId}`)
                } else if (task.type === 'EXPENSE') {
                    // A bill paid by hand stays due until the user marks it paid
                    continue
                }

                await databaseService.updateRecurringInternal(task.id, task.userId, {
                    lastProcessedAt: new Date(),
                    nextDueDate: nextOccurrence(task.nextDueDate, task.frequency)
                })
            } catch (err) {
                logger.error(`[Cron] Failed to process task ${task.id}:`, err.message)
            }
        }
    } catch (error) {
        logger.error('[Cron] Error in recurring job:', error)
    }
}

// Run every day at midnight (00:00)
export const initRecurringJob = () => {
    cron.schedule('0 0 * * *', processRecurringTransactions)
    logger.info('[Cron] Recurring transaction job initialized (daily at 00:00).')

    // Also run once on startup to catch up if server was down
    processRecurringTransactions()
}
