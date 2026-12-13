import cron from 'node-cron'
import dayjs from 'dayjs'
import databaseService from '../service/databaseService.js'
import netWorthSnapshotModel from '../model/netWorthSnapshotModel.js'
import logger from '../util/logger.js'

/**
 * Saves each person's net worth for this month. `onlyMissing` skips people already saved,
 * so a restart on the 1st does not redo everyone. One person failing never stops the rest.
 */
export const saveNetWorthSnapshots = async ({ onlyMissing = false } = {}) => {
    try {
        const month = dayjs().startOf('month').format('YYYY-MM-DD')
        const ids = onlyMissing ? await netWorthSnapshotModel.userIdsMissing(month) : await netWorthSnapshotModel.allUserIds()
        for (const id of ids) {
            try {
                await databaseService.recordNetWorthSnapshot(id)
            } catch (err) {
                logger.error(`[Cron] Could not save net worth for user ${id}: ${err.message}`)
            }
        }
    } catch (error) {
        logger.error('[Cron] Error in net worth snapshot job:', error)
    }
}

export const initNetWorthSnapshotJob = () => {
    // 00:10 on the 1st of every month
    cron.schedule('10 0 1 * *', () => saveNetWorthSnapshots())
    logger.info('[Cron] Net worth snapshot job initialized (monthly).')

    // After a deploy or a restart, fill in any month that was missed
    saveNetWorthSnapshots({ onlyMissing: true })
}
