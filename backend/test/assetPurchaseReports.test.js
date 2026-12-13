import { jest, describe, test, expect } from '@jest/globals'
import transactionModel from '../src/model/transactionModel.js'

describe('an asset purchase in reports', () => {
    test('is not counted as spending, but still moves the money in the accounts', async () => {
        const query = jest.fn().mockResolvedValue([[{}]])
        await transactionModel.getReportSummary(1, new Date(), new Date(), {}, { query })
        await transactionModel.getReportByCategory(1, new Date(), new Date(), 'expense', { query })
        await transactionModel.getReportTrend(1, new Date(), new Date(), 'day', 0, { query })

        const [summary, byCategory, trend] = query.mock.calls.map(([sql]) => sql)
        // the asset points at its purchase; no title match, so a user's own "Asset Purchase" entry still counts
        for (const sql of [summary, byCategory, trend]) expect(sql).toContain('assets ast WHERE ast.transactionId = t.id')
        expect(summary).not.toMatch(/LIKE/i)
        // the trend's net change is how the accounts moved, so the purchase stays in it
        const netChange = trend.slice(trend.indexOf('as expense,'))
        expect(netChange).not.toContain('assets ast')
    })
})
