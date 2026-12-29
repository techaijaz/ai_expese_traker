import dayjs from 'dayjs'
import budgetModel from '../model/budgetModel.js'
import { clientNow, fromClientTime } from '../util/clientTime.js'

export default {
    /**
     * A month's budgets, spent counted straight from the entries in the person's own month.
     * offset is minutes ahead of UTC as the app sends it; null reads the month by the server clock.
     * month is 'YYYY-MM'; without it, the person's current month.
     */
    getBudgetProgress: async (userId, offset = null, month = null) => {
        const shown = month ? dayjs(`${month}-01`) : clientNow(offset)
        const from = fromClientTime(shown.startOf('month').toDate(), offset)
        const to = fromClientTime(shown.endOf('month').toDate(), offset)
        const rows = await budgetModel.findAllWithSpent(userId, from, to)

        return rows.map((b) => {
            const budgetAmount = Number(b.amount)
            const spentAmount = Number(b.spent)
            return {
                id: b.publicId,
                categoryId: b.cat_publicId,
                categoryName: b.cat_name,
                categoryIcon: b.cat_icon || 'Folder',
                budgetAmount,
                spentAmount,
                remaining: Math.max(0, budgetAmount - spentAmount),
                percent: budgetAmount > 0 ? Math.round((spentAmount / budgetAmount) * 100) : 0,
                notes: b.notes
            }
        })
    }
}
