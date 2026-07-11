import cron from 'node-cron'
import databaseService from '../service/databaseService.js'
import dayjs from 'dayjs'
import logger from '../util/logger.js'
import config from '../config/config.js'
import https from 'https'
import http from 'http'

const processRecurringTransactions = async () => {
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
                } else {
                    // Just notify if it's manual (for now just log)
                    logger.info(`[Cron] Manual task due: ${task.title} for user ${task.userId}`)
                }

                // Update nextDueDate
                let nextDate = dayjs(task.nextDueDate)
                switch (task.frequency) {
                    case 'DAILY':
                        nextDate = nextDate.add(1, 'day')
                        break
                    case 'WEEKLY':
                        nextDate = nextDate.add(1, 'week')
                        break
                    case 'MONTHLY':
                        nextDate = nextDate.add(1, 'month')
                        break
                    case 'QUARTERLY':
                        nextDate = nextDate.add(3, 'month')
                        break
                    case 'YEARLY':
                        nextDate = nextDate.add(1, 'year')
                        break
                }

                await databaseService.updateRecurringInternal(task.id, task.userId, {
                    lastProcessedAt: new Date(),
                    nextDueDate: nextDate.toDate()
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

    // Keep-Alive Ping every 14 minutes for Render
    cron.schedule('*/14 * * * *', () => {
        if (config.SERVER_URL) {
            logger.info(`[Keep-Alive] Pinging ${config.SERVER_URL} to prevent sleep...`)
            const protocol = config.SERVER_URL.startsWith('https') ? https : http;
            protocol.get(config.SERVER_URL, (res) => {
                logger.info(`[Keep-Alive] Ping successful, status code: ${res.statusCode}`)
            }).on('error', (err) => {
                logger.error(`[Keep-Alive] Ping failed: ${err.message}`)
            })
        }
    })
    logger.info('[Cron] Keep-Alive job initialized (every 14 mins).')
}
