import { jest, describe, test, expect, afterEach } from '@jest/globals'
import dayjs from 'dayjs'
import databaseService from '../src/service/databaseService.js'
import netWorthSnapshotModel from '../src/model/netWorthSnapshotModel.js'
import { saveNetWorthSnapshots } from '../src/job/netWorthSnapshotJob.js'
import logger from '../src/util/logger.js'

afterEach(() => jest.restoreAllMocks())

const overview = {
    netWorth: 1435800,
    liquidAssets: 245000,
    investments: 680000,
    physicalAssets: 950000,
    receivables: 37500,
    overdrawn: 6500,
    breakdown: { formalLoans: 420000, creditCardDebt: 38200, informalDebt: 12000 }
}
const thisMonth = dayjs().startOf('month').format('YYYY-MM-DD')

describe('saving a net worth snapshot', () => {
    test('keeps every part apart under the first day of this month', async () => {
        jest.spyOn(databaseService, 'getNetWorthOverview').mockResolvedValue(overview)
        const upsert = jest.spyOn(netWorthSnapshotModel, 'upsert').mockResolvedValue()

        await databaseService.recordNetWorthSnapshot(7)

        expect(upsert).toHaveBeenCalledWith(7, thisMonth, 1435800, {
            liquidAssets: 245000,
            investments: 680000,
            physicalAssets: 950000,
            receivables: 37500,
            formalLoans: 420000,
            creditCardDebt: 38200,
            overdrawn: 6500,
            informalDebt: 12000
        })
    })
})

describe('net worth history', () => {
    test('is the saved months followed by today, oldest first', async () => {
        jest.spyOn(databaseService, 'getNetWorthOverview').mockResolvedValue(overview)
        jest.spyOn(netWorthSnapshotModel, 'findByUser').mockResolvedValue([
            { month: '2026-09-01', netWorth: 1394000 },
            { month: '2026-10-01', netWorth: 1402300 }
        ])

        const history = await databaseService.getNetWorthHistory(7)

        expect(history.map((h) => h.netWorth)).toEqual([1394000, 1402300, 1435800])
        expect(history[0].date).toBe('2026-09-01')
    })

    test('this month\'s saved figure is replaced by today\'s, so a month is never shown twice', async () => {
        jest.spyOn(databaseService, 'getNetWorthOverview').mockResolvedValue(overview)
        jest.spyOn(netWorthSnapshotModel, 'findByUser').mockResolvedValue([
            { month: '2026-01-01', netWorth: 1000000 },
            { month: thisMonth, netWorth: 1111111 }
        ])

        const history = await databaseService.getNetWorthHistory(7)

        expect(history.map((h) => h.netWorth)).toEqual([1000000, 1435800])
    })

    test('with nothing saved yet it is the one live point, as before', async () => {
        jest.spyOn(databaseService, 'getNetWorthOverview').mockResolvedValue(overview)
        jest.spyOn(netWorthSnapshotModel, 'findByUser').mockResolvedValue([])

        expect(await databaseService.getNetWorthHistory(7)).toHaveLength(1)
    })
})

describe('the monthly snapshot job', () => {
    test('one person failing does not stop the others', async () => {
        jest.spyOn(logger, 'error').mockImplementation(() => {})
        jest.spyOn(netWorthSnapshotModel, 'allUserIds').mockResolvedValue([1, 2, 3])
        const record = jest.spyOn(databaseService, 'recordNetWorthSnapshot').mockImplementation(async (id) => {
            if (id === 2) throw new Error('boom')
        })

        await saveNetWorthSnapshots()

        expect(record.mock.calls.map((c) => c[0])).toEqual([1, 2, 3])
    })

    test('after a restart it only fills in people who are missing this month', async () => {
        const missing = jest.spyOn(netWorthSnapshotModel, 'userIdsMissing').mockResolvedValue([5])
        const all = jest.spyOn(netWorthSnapshotModel, 'allUserIds')
        const record = jest.spyOn(databaseService, 'recordNetWorthSnapshot').mockResolvedValue()

        await saveNetWorthSnapshots({ onlyMissing: true })

        expect(missing).toHaveBeenCalledWith(thisMonth)
        expect(all).not.toHaveBeenCalled()
        expect(record.mock.calls.map((c) => c[0])).toEqual([5])
    })
})
