import dayjs from 'dayjs'
import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationReportQuery } from '../service/validationService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import responseMessage from '../constant/responseMessage.js'

const getDatesForPeriod = (period, customStart, customEnd, fiscalYear = 'APR-MAR', month = null, year = null) => {
    const today = dayjs().endOf('day')
    let startDate, endDate, prevStartDate, prevEndDate

    // If month and year are provided, override period to custom/monthly for that month
    if (month !== null && year !== null) {
        startDate = dayjs().year(year).month(month).startOf('month')
        endDate = startDate.endOf('month')
        prevStartDate = startDate.subtract(1, 'month')
        prevEndDate = startDate.subtract(1, 'day')

        return {
            current: { start: startDate.format('YYYY-MM-DD'), end: endDate.format('YYYY-MM-DD') },
            previous: { start: prevStartDate.format('YYYY-MM-DD'), end: prevEndDate.format('YYYY-MM-DD') }
        }
    }

    // If dates are provided but period is not 'custom', force 'custom'
    let effectivePeriod = period
    if (customStart && customEnd && period !== 'custom') {
        effectivePeriod = 'custom'
    }

    switch (effectivePeriod) {
        case 'monthly':
            startDate = today.startOf('month')
            endDate = today.endOf('month')
            prevStartDate = startDate.subtract(1, 'month')
            prevEndDate = startDate.subtract(1, 'day')
            break
        case 'quarterly': {
            const currentMonth = today.month()
            const quarterStartMonth = Math.floor(currentMonth / 3) * 3
            startDate = today.month(quarterStartMonth).startOf('month')
            endDate = startDate.add(3, 'month').subtract(1, 'day')
            prevStartDate = startDate.subtract(3, 'month')
            prevEndDate = startDate.subtract(1, 'day')
            break
        }
        case 'yearly':
            startDate = today.startOf('year')
            endDate = today.endOf('year')
            prevStartDate = startDate.subtract(1, 'year')
            prevEndDate = startDate.subtract(1, 'day')
            break
        case 'fy': {
            const startMonth = fiscalYear === 'APR-MAR' ? 3 : 0
            const currentYear = today.month() < startMonth ? today.year() - 1 : today.year()
            startDate = dayjs().year(currentYear).month(startMonth).startOf('month')
            endDate = startDate.add(1, 'year').subtract(1, 'day')
            prevStartDate = startDate.subtract(1, 'year')
            prevEndDate = startDate.subtract(1, 'day')
            break
        }
        case 'last6months':
            startDate = today.subtract(5, 'month').startOf('month')
            endDate = today.endOf('month')
            prevStartDate = startDate.subtract(6, 'month')
            prevEndDate = startDate.subtract(1, 'day')
            break
        case 'custom': {
            startDate = dayjs(customStart).startOf('day')
            endDate = dayjs(customEnd).endOf('day')
            // For custom range, we can compare with the previous period of same length
            const diff = endDate.diff(startDate, 'day') + 1
            prevStartDate = startDate.subtract(diff, 'day')
            prevEndDate = startDate.subtract(1, 'day')
            break
        }
        case 'all':
            startDate = dayjs('2000-01-01')
            endDate = today.add(10, 'year')
            prevStartDate = null
            prevEndDate = null
            break
        default:
            startDate = today.startOf('month')
            endDate = today.endOf('month')
            prevStartDate = startDate.subtract(1, 'month')
            prevEndDate = startDate.subtract(1, 'day')
    }

    return {
        current: { start: startDate.format('YYYY-MM-DD'), end: endDate.format('YYYY-MM-DD') },
        previous: prevStartDate ? { start: prevStartDate.format('YYYY-MM-DD'), end: prevEndDate.format('YYYY-MM-DD') } : null
    }
}

const reportController = {
    getOverview: async (req, res, next) => {
        try {
            const { query } = req
            const userId = req.authenticatedUser.id

            const { error, value } = validateJoiSchema(validationReportQuery, query)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const { period, startDate: customStart, endDate: customEnd, month, year } = value

            const settings = await databaseService.getSettingsByUserId(userId)
            const fiscalYear = settings?.fiscalYear || 'APR-MAR'

            const { current, previous } = getDatesForPeriod(period, customStart, customEnd, fiscalYear, month, year)

            const [currentData, totalBalance] = await Promise.all([
                databaseService.getReportSummary(userId, current.start, current.end),
                databaseService.getTotalBalance(userId)
            ])

            let previousData = null
            let comparison = { incomeChange: 0, expenseChange: 0, savingsChange: 0 }

            if (previous) {
                previousData = await databaseService.getReportSummary(userId, previous.start, previous.end)

                const calcGrowth = (curr, prev) => {
                    if (!prev || prev === 0) return curr > 0 ? 100 : 0
                    return ((curr - prev) / Math.abs(prev)) * 100
                }

                comparison = {
                    incomeChange: Number(calcGrowth(currentData.income, previousData.income).toFixed(1)),
                    expenseChange: Number(calcGrowth(currentData.expense, previousData.expense).toFixed(1)),
                    savingsChange: Number(calcGrowth(currentData.savings, previousData.savings).toFixed(1))
                }
            }

            httpResponse(req, res, 200, responseMessage.SUCCESS, {
                totalBalance,
                currentMonth: currentData,
                comparison,
                period: {
                    current,
                    previous
                },
                summary: currentData, // Keep for backward compatibility if needed
                growth: comparison // Keep for backward compatibility if needed
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getCategories: async (req, res, next) => {
        try {
            const { query } = req
            const userId = req.authenticatedUser.id

            const { error, value } = validateJoiSchema(validationReportQuery, query)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const { period, startDate: customStart, endDate: customEnd, type = 'expense', month, year } = value

            const settings = await databaseService.getSettingsByUserId(userId)
            const fiscalYear = settings?.fiscalYear || 'APR-MAR'

            const { current } = getDatesForPeriod(period, customStart, customEnd, fiscalYear, month, year)

            const categories = await databaseService.getReportByCategory(userId, current.start, current.end, type)

            httpResponse(req, res, 200, responseMessage.SUCCESS, {
                period: current,
                type,
                categories
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getTrend: async (req, res, next) => {
        try {
            const { query } = req
            const userId = req.authenticatedUser.id

            const { error, value } = validateJoiSchema(validationReportQuery, query)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const { period, startDate: customStart, endDate: customEnd, groupBy, month, year } = value

            const settings = await databaseService.getSettingsByUserId(userId)
            const fiscalYear = settings?.fiscalYear || 'APR-MAR'

            const { current } = getDatesForPeriod(period, customStart, customEnd, fiscalYear, month, year)

            let finalGroupBy = groupBy
            if (!finalGroupBy) {
                if (['yearly', 'fy', 'last6months'].includes(period)) {
                    finalGroupBy = 'month'
                } else {
                    finalGroupBy = 'day'
                }
            }

            const trend = await databaseService.getReportTrend(userId, current.start, current.end, finalGroupBy)

            // Map trend data to include 'month' if grouped by month
            const mappedTrend = trend.map((item) => ({
                ...item,
                month: finalGroupBy === 'month' ? item.label : undefined,
                week: finalGroupBy === 'week' ? item.label : undefined
            }))

            httpResponse(req, res, 200, responseMessage.SUCCESS, mappedTrend)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getUpcoming: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const upcoming = await databaseService.getUpcomingTransactions(userId)

            httpResponse(req, res, 200, responseMessage.SUCCESS, upcoming)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getRecent: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const transactions = await databaseService.getTransactionsByUserId(userId, {
                limit: 5,
                page: 1
            })

            httpResponse(req, res, 200, responseMessage.SUCCESS, transactions)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}

export default reportController
