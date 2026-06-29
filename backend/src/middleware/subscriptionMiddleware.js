import pool from '../config/database.js'
import httpError from '../util/httpError.js'
import responseMessage from '../constant/responseMessage.js'

export const checkAccountLimit = async (req, res, next) => {
    try {
        const user = req.user
        
        // Check if user is on basic plan or trial expired
        const now = new Date()
        const trialEnd = new Date(user.trialEnd)
        
        const isBasic = user.plan === 'BASIC' || (user.trialEnd && now > trialEnd)
        
        if (isBasic) {
            // Check account count
            const [rows] = await pool.query('SELECT COUNT(id) as count FROM accounts WHERE userId = ?', [user.id])
            const accountCount = rows[0].count
            
            // BASIC limit: 3 accounts (2 bank + 1 cash, as per pricing)
            if (accountCount >= 3) {
                return httpError(next, new Error('Please upgrade to Pro to add more accounts.'), req, 403)
            }
        }
        
        next()
    } catch (err) {
        httpError(next, err, req, 500)
    }
}

export const checkBudgetLimit = async (req, res, next) => {
    try {
        const user = req.user
        
        const now = new Date()
        const trialEnd = new Date(user.trialEnd)
        const isBasic = user.plan === 'BASIC' || (user.trialEnd && now > trialEnd)
        
        if (isBasic) {
            const [rows] = await pool.query('SELECT COUNT(id) as count FROM budgets WHERE userId = ?', [user.id])
            const budgetCount = rows[0].count
            
            // BASIC limit: 3 budgets
            if (budgetCount >= 3) {
                return httpError(next, new Error('Please upgrade to Pro to add more budgets.'), req, 403)
            }
        }
        
        next()
    } catch (err) {
        httpError(next, err, req, 500)
    }
}

export const checkCategoryLimit = async (req, res, next) => {
    try {
        const user = req.user
        
        const now = new Date()
        const trialEnd = new Date(user.trialEnd)
        const isBasic = user.plan === 'BASIC' || (user.trialEnd && now > trialEnd)
        
        if (isBasic) {
            const [rows] = await pool.query('SELECT COUNT(id) as count FROM categories WHERE userId = ? AND isSystem = false', [user.id])
            const categoryCount = rows[0].count
            
            // BASIC limit: 10 custom categories
            if (categoryCount >= 10) {
                return httpError(next, new Error('Please upgrade to Pro to add more custom categories.'), req, 403)
            }
        }
        
        next()
    } catch (err) {
        httpError(next, err, req, 500)
    }
}

export const checkProFeature = async (req, res, next) => {
    try {
        const user = req.user
        
        const now = new Date()
        const trialEnd = new Date(user.trialEnd)
        const isBasic = user.plan === 'BASIC' || (user.trialEnd && now > trialEnd)
        
        if (isBasic) {
            return httpError(next, new Error('This is a Pro feature. Please upgrade your plan to access it.'), req, 403)
        }
        
        next()
    } catch (err) {
        httpError(next, err, req, 500)
    }
}
