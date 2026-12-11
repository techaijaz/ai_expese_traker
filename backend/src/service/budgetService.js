import budgetModel from '../model/budgetModel.js'
import budgetPeriodModel from '../model/budgetPeriodModel.js'
import transactionModel from '../model/transactionModel.js'
import dayjs from 'dayjs'
import logger from '../util/logger.js'

export default {
    /**
     * Updates the spent amount for a specific budget period.
     * Called when a transaction is created, updated, or deleted.
     */
    updateBudgetProgress: async (userId, categoryId, date, connection = null) => {
        const d = dayjs(date)
        const month = d.month() + 1
        const year = d.year()

        const budget = await budgetModel.findOne({ userId, categoryId, isActive: true })
        if (!budget) return

        // 1. Calculate total spent for this category in this month
        const startOfMonth = d.startOf('month').format('YYYY-MM-DD HH:mm:ss')
        const endOfMonth = d.endOf('month').format('YYYY-MM-DD HH:mm:ss')

        const totalSpent = await transactionModel.getMonthlySpentByCategory(userId, categoryId, startOfMonth, endOfMonth)

        // 2. Get existing period to check alert status
        const existingPeriod = await budgetPeriodModel.findOne({ userId, budgetId: budget.id, month, year })

        let isAlertSent = existingPeriod ? existingPeriod.isAlertSent : false
        const threshold = budget.amount * (budget.alertThreshold / 100)

        if (totalSpent >= threshold && !isAlertSent) {
            logger.info(`Alert: Budget for category ${categoryId} is at ${Math.round((totalSpent / budget.amount) * 100)}%`)
            isAlertSent = true
        } else if (totalSpent < threshold && isAlertSent) {
            isAlertSent = false
        }

        // 3. Update or create the budget period
        const periodData = {
            userId,
            budgetId: budget.id,
            month,
            year,
            spentAmount: totalSpent,
            allocatedAmount: budget.amount,
            isAlertSent
        }

        return await budgetPeriodModel.upsert(periodData, connection)
    },

    getBudgetProgress: async (userId) => {
        const now = dayjs()
        const month = now.month() + 1
        const year = now.year()

        const budgets = await budgetModel.findAll(userId)

        const progress = await Promise.all(
            budgets.map(async (b) => {
                const period = await budgetPeriodModel.findOne({ userId, budgetId: b.id, month, year })

                const categoryId = b.category?.publicId || null
                const categoryName = b.category?.name || 'Unknown'
                const categoryIcon = b.category?.icon || '📁'

                if (!period) {
                    return {
                        id: b.publicId,
                        categoryId,
                        categoryName,
                        categoryIcon,
                        budgetAmount: Number(b.amount),
                        spentAmount: 0,
                        remaining: Number(b.amount),
                        percent: 0,
                        period: b.period
                    }
                }

                return {
                    id: b.publicId,
                    categoryId,
                    categoryName,
                    categoryIcon,
                    budgetAmount: Number(b.amount),
                    spentAmount: parseFloat(period.spentAmount),
                    remaining: Math.max(0, b.amount - period.spentAmount),
                    percent: Math.min(100, Math.round((period.spentAmount / b.amount) * 100)),
                    period: b.period
                }
            })
        )

        return progress
    }
}
