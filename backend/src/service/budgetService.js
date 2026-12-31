import dayjs from 'dayjs'
import budgetModel from '../model/budgetModel.js'
import { clientNow, fromClientTime } from '../util/clientTime.js'

// A rounded percent must not tell a different story than the money: 99.6% used is 99, 100.2% is 101
const percentOf = (spent, amount) => {
    if (amount <= 0) return 0
    const rounded = Math.round((spent / amount) * 100)
    if (spent > amount) return Math.max(101, rounded)
    if (spent === amount) return 100
    return Math.min(99, rounded)
}

const refuse = (clientStatus, message) => Object.assign(new Error(message), { clientStatus })

export default {
    /**
     * A budget may sit on an expense category only, and never on one whose money another budget already counts
     * (the same category, its parent, or one of its subcategories). Throws what the person should read.
     */
    assertRoom: async (userId, category, exceptPublicId, connection) => {
        if (category.type !== 'EXPENSE') throw refuse(422, 'A budget can only be set on an expense category.')
        const found = await budgetModel.findOverlapping(userId, category, exceptPublicId, connection)
        const same = found.find((b) => b.categoryId === category.id)
        if (same) throw refuse(409, `${category.name} already has a budget. Edit that one instead.`)
        const parent = found.find((b) => b.categoryId === category.parentId)
        if (parent) throw refuse(409, `${parent.name} already counts what ${category.name} spends. Edit or remove that budget first.`)
        if (found.length) throw refuse(409, `${found[0].name}, a subcategory of ${category.name}, already has a budget. Edit or remove that one first.`)
    },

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
            const over = spentAmount > budgetAmount
            return {
                id: b.publicId,
                categoryId: b.cat_publicId,
                categoryName: b.cat_name,
                categoryIcon: b.cat_icon || 'Folder',
                budgetAmount,
                spentAmount,
                remaining: Math.max(0, budgetAmount - spentAmount),
                over,
                percent: percentOf(spentAmount, budgetAmount),
                notes: b.notes
            }
        })
    }
}
