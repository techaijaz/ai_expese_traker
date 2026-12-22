import { GoogleGenerativeAI } from '@google/generative-ai'
import databaseService from '../service/databaseService.js'
import accountModel from '../model/accountModel.js'
import categoryModel from '../model/categoryModel.js'
import partyModel from '../model/partyModel.js'
import loanModel from '../model/loanModel.js'
import transactionModel from '../model/transactionModel.js'
import budgetService from '../service/budgetService.js'
import recurringModel from '../model/recurringModel.js'
import formalLoanModel from '../model/formalLoanModel.js'
import splitEventModel from '../model/splitEventModel.js'
import splitMemberModel from '../model/splitMemberModel.js'
import splitTransactionModel from '../model/splitTransactionModel.js'
import splitSettlementService from '../service/splitSettlementService.js'
import assetModel from '../model/assetModel.js'
import aiUsageModel from '../model/aiUsageModel.js'
import aiConfigService from '../service/aiConfigService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import logger from '../util/logger.js'
import { generateWithRetry, isGeminiBusy } from '../util/geminiRetry.js'
import dayjs from 'dayjs'

const MAX_HISTORY_MESSAGES = 30
const MAX_MESSAGE_LENGTH = 4000
const MAX_TOOL_ROUNDS = 8

const sanitizeHistory = (history) => {
    if (!Array.isArray(history)) return []
    return history
        .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.content === 'string')
        .slice(-MAX_HISTORY_MESSAGES)
        .map((h) => ({
            role: h.role,
            content: h.content.slice(0, MAX_MESSAGE_LENGTH)
        }))
}

const getDateRangeForPeriod = (period) => {
    const now = dayjs()
    switch (period) {
        case 'last_month':
            return {
                startDate: now.subtract(1, 'month').startOf('month').format('YYYY-MM-DD'),
                endDate: now.subtract(1, 'month').endOf('month').format('YYYY-MM-DD')
            }
        case 'this_year':
            return {
                startDate: now.startOf('year').format('YYYY-MM-DD'),
                endDate: now.format('YYYY-MM-DD')
            }
        case 'last_7_days':
            return {
                startDate: now.subtract(7, 'day').format('YYYY-MM-DD'),
                endDate: now.format('YYYY-MM-DD')
            }
        case 'this_month':
        default:
            return {
                startDate: now.startOf('month').format('YYYY-MM-DD'),
                endDate: now.format('YYYY-MM-DD')
            }
    }
}

const safeExtractReplyText = (response) => {
    try {
        const text = response.text()
        if (text && text.trim()) return text
    } catch (_) {
        // response.text() throws when the model returns no text part
    }

    const parts = response.candidates?.[0]?.content?.parts
    if (Array.isArray(parts)) {
        const textParts = parts.filter((p) => p.text).map((p) => p.text)
        if (textParts.length > 0) return textParts.join('')
    }

    return 'I processed your request but could not generate a readable response. Please try rephrasing your question.'
}

const isRecurringActive = (status) => status === 1 || status === true || status === '1' || status === 'ACTIVE'

const buildBudgetResult = (progress, { overBudgetOnly = false } = {}) => {
    let budgets = progress
    if (overBudgetOnly) {
        budgets = progress.filter((b) => b.percent >= 100)
    }
    const totalBudget = progress.reduce((s, b) => s + Number(b.budgetAmount || 0), 0)
    const totalSpent = progress.reduce((s, b) => s + Number(b.spentAmount || 0), 0)
    const overBudget = progress.filter((b) => b.percent >= 100)
    return {
        summary: {
            totalBudget,
            totalSpent,
            totalRemaining: Math.max(0, totalBudget - totalSpent),
            budgetCount: progress.length,
            overBudgetCount: overBudget.length,
            overBudgetCategories: overBudget.map((b) => b.categoryName)
        },
        budgets
    }
}

const buildRecurringResult = (items, { activeOnly = false, type = null } = {}) => {
    let recurring = items
    if (activeOnly) {
        recurring = recurring.filter((r) => isRecurringActive(r.status))
    }
    if (type) {
        recurring = recurring.filter((r) => r.type === type)
    }
    const active = items.filter((r) => isRecurringActive(r.status))
    return {
        summary: {
            totalCount: items.length,
            activeCount: active.length,
            activeMonthlyExpense: active.filter((r) => r.type === 'expense').reduce((s, r) => s + Number(r.amount || 0), 0),
            activeMonthlyIncome: active.filter((r) => r.type === 'income').reduce((s, r) => s + Number(r.amount || 0), 0)
        },
        recurring
    }
}

const buildFormalLoanResult = (loans, { activeOnly = false } = {}) => {
    let list = loans
    if (activeOnly) {
        list = loans.filter((l) => l.status === 'ACTIVE')
    }
    const active = loans.filter((l) => l.status === 'ACTIVE')
    return {
        summary: {
            totalLoans: loans.length,
            activeLoans: active.length,
            totalOutstanding: active.reduce((s, l) => s + Number(l.outstandingBalance || 0), 0),
            totalMonthlyEmi: active.reduce((s, l) => s + Number(l.emiAmount || 0), 0),
            banks: [...new Set(active.map((l) => l.bankName).filter(Boolean))]
        },
        loans: list
    }
}

const buildPersonalDebtResult = (debts, parties, { activeOnly = false } = {}) => {
    let list = debts
    if (activeOnly) {
        list = debts.filter((d) => d.status !== 'PAID')
    }
    const active = debts.filter((d) => d.status !== 'PAID')
    let totalBorrowed = 0
    let totalLent = 0
    active.forEach((d) => {
        const amt = Number(d.amount || 0)
        if (d.type === 'BORROWED') totalBorrowed += amt
        else if (d.type === 'LENT') totalLent += amt
    })
    let netBorrowedFromParties = 0
    let netLentToParties = 0
    parties.forEach((p) => {
        const nd = Number(p.netDebt || 0)
        if (nd < 0) netBorrowedFromParties += Math.abs(nd)
        else if (nd > 0 && !p.isNpa) netLentToParties += nd
    })
    return {
        summary: {
            activeDebtRecords: active.length,
            totalBorrowed,
            totalLent,
            netBorrowedFromParties,
            netLentToParties,
            netPersonalDebt: netBorrowedFromParties - netLentToParties
        },
        debts: list,
        parties: parties.map((p) => ({
            name: p.name,
            relation: p.relation,
            netDebt: Number(p.netDebt || 0),
            isNpa: Boolean(p.isNpa),
            publicId: p.publicId
        }))
    }
}

const buildTotalDebtSummary = async (userId) => {
    const [formalLoans, personalDebts, parties, netWorth] = await Promise.all([
        formalLoanModel.findAll(userId),
        loanModel.findAll(userId),
        partyModel.findByUserId(userId),
        databaseService.getNetWorthOverview(userId)
    ])
    const formal = buildFormalLoanResult(formalLoans, { activeOnly: true })
    const personal = buildPersonalDebtResult(personalDebts, parties, { activeOnly: true })
    const creditCardDebt = Number(netWorth.breakdown?.creditCardDebt || 0)
    const totalLiabilities = Number(netWorth.totalLiabilities || 0)
    return {
        totalLiabilities,
        creditCardDebt,
        formalLoans: formal.summary,
        personalDebt: personal.summary,
        breakdown: netWorth.breakdown
    }
}

const getSystemInstruction = (userLanguage) => {
    const langMap = {
        'en': 'English',
        'hi': 'Hindi'
    }
    const defaultLanguageName = langMap[userLanguage] || 'English'

    return `You are "AI Expense Assistant", a premium personal finance assistant.
You can help the user with:
- Tracking their expenses, income, transfers, and debts.
- Answering questions about their account balances, transactions, net worth, assets, and total debt.
- Adding new transactions on their behalf (only after explicit user confirmation).
- Helping them analyze their budget and spending patterns.

CRITICAL RULES:
1. RESTRICTED SCOPE: You MUST ONLY answer questions related to the user's expenses, debts, budgets, accounts, transactions, or general personal finance/expense tracker tasks. If the user asks about ANY unrelated topic (e.g. general knowledge, history, programming/code, science, translating, writing stories, math unrelated to their expenses, etc.), you MUST politely refuse to answer. You should reply: "I am your AI Expense assistant and can only help you with your expenses, debts, budgets, and transaction related questions."
2. LANGUAGE RULES & ADAPTATION:
   - The user's default preferred language is ${defaultLanguageName} (language code: '${userLanguage}').
   - You MUST respond to the user in this preferred language by default.
   - However, if the user starts communicating or asks a query in any other language (e.g. Hindi, Hinglish, Spanish, French, etc.), you MUST adapt immediately and reply to them in that same language.
3. Database UUIDs: To add a transaction, you need the UUIDs (publicId) of the account/category/party. First call get_accounts/get_categories/get_parties to retrieve the list of accounts/categories/parties. Then, map the user's description (e.g. "Cash" or "Food") to the correct UUID from those lists. NEVER guess or invent a UUID. If an account or category is not found, ask the user to clarify or suggest creating one.
4. Data Isolation: You only have access to the current user's data via tools. Never mention user IDs or internal database integer IDs, focus on user-facing names.
5. NO INTERNAL THOUGHTS: You MUST ONLY output the final response intended for the user. NEVER include your internal reasoning, chain of thought, or meta-commentary (e.g. do not say "The user asked in Hinglish", "I should reply...", "Wait, let me double check"). Give the direct answer immediately.
6. NET WORTH: When the user asks about net worth, total wealth, or overall financial position, ALWAYS call get_net_worth. Do NOT manually sum only account balances — net worth includes physical assets, accounts, loans, and informal debts.
7. TRANSACTION CONFIRMATION: Before creating any transaction, call add_transaction with confirmed=false first to preview details. Present the preview to the user and ask for explicit confirmation. Only call add_transaction with confirmed=true after the user clearly agrees (e.g. "yes", "confirm", "ok add it", "haan add karo").
8. BUDGETS: For budget, spending limit, or "kitna budget bacha hai" questions, use get_budgets.
9. RECURRING: For subscriptions, bills, salary, EMI reminders, or recurring payments, use get_recurring or get_upcoming_bills.
10. FORMAL LOANS: For bank loans, home loan, car loan, EMI, or outstanding bank debt, use get_formal_loans. Do NOT use get_personal_debts for bank loans.
11. PERSONAL DEBT: For money borrowed/lent from friends, family, or contacts (udhaar, dost se paisa), use get_personal_debts. Do NOT confuse with formal bank loans.
12. TOTAL DEBT: When user asks for total debt, kitna karza hai, or overall liabilities, use get_total_debt_summary.
13. Today's date context: The current timestamp is ${new Date().toISOString()}. Use this to resolve relative date queries (e.g. "yesterday", "this month", "last week").`
}

const TOOLS = [
    {
        functionDeclarations: [
            {
                name: 'get_accounts',
                description: 'Get list of all accounts for the current user (includes name, type, balance, publicId).'
            },
            {
                name: 'get_categories',
                description: 'Get list of all categories for the current user (includes name, type, icon, publicId).'
            },
            {
                name: 'get_parties',
                description: 'Get list of all parties/contacts for the current user (includes name, relation, netDebt, publicId).'
            },
            {
                name: 'get_personal_debts',
                description: 'Get personal/informal debts with friends, family, or contacts (udhaar). Includes borrowed/lent amounts, party-wise net debt, and summary. Use for personal debt NOT bank loans.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        activeOnly: { type: 'BOOLEAN', description: 'If true, return only unpaid/pending debts (default true)' }
                    }
                }
            },
            {
                name: 'get_total_debt_summary',
                description: 'Get combined total debt overview: formal bank loans, personal/informal debts, credit card debt, and total liabilities. Use when user asks total debt or kitna karza hai.'
            },
            {
                name: 'get_assets',
                description: 'Get list of all physical/financial assets (e.g. gold, property, investments) for the current user (includes name, type, currentValue, initialValue, publicId).'
            },
            {
                name: 'get_net_worth',
                description: 'Get the user\'s complete net worth overview including total assets, total liabilities, net worth amount, and breakdown (formal loans, credit card debt, informal debt). Use this for any net worth or overall wealth questions.'
            },
            {
                name: 'get_financial_totals',
                description: 'Get overall financial totals: total account balance, lifetime total income, and lifetime total expenses.'
            },
            {
                name: 'get_spending_summary',
                description: 'Get income, expense, and savings summary for a time period.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        period: {
                            type: 'STRING',
                            description: 'Time period: \'this_month\', \'last_month\', \'this_year\', or \'last_7_days\''
                        }
                    }
                }
            },
            {
                name: 'get_spending_by_category',
                description: 'Get spending or income breakdown by category for a time period.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        period: {
                            type: 'STRING',
                            description: 'Time period: \'this_month\', \'last_month\', \'this_year\', or \'last_7_days\''
                        },
                        type: {
                            type: 'STRING',
                            description: 'Transaction type to group by: \'expense\' or \'income\'. Defaults to \'expense\'.'
                        }
                    }
                }
            },
            {
                name: 'get_upcoming_bills',
                description: 'Get upcoming recurring bills and subscriptions due soon.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        limit: { type: 'NUMBER', description: 'Maximum number of upcoming items to return (default 5)' }
                    }
                }
            },
            {
                name: 'get_transactions',
                description: 'Get transactions list for the current user with optional filters.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        search: { type: 'STRING', description: 'Search term/title of transactions' },
                        type: { type: 'STRING', description: 'Transaction type: \'expense\', \'income\', \'transfer\', \'debt\', \'repayment\'' },
                        limit: { type: 'NUMBER', description: 'Maximum number of transactions to return' }
                    }
                }
            },
            {
                name: 'add_transaction',
                description: 'Create a new transaction (expense, income, transfer, debt, or repayment) for the current user. Must call with confirmed=false first to preview, then confirmed=true only after user explicitly approves.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        amount: { type: 'NUMBER', description: 'Amount of transaction' },
                        type: { type: 'STRING', description: 'Transaction type: \'expense\', \'income\', \'transfer\', \'debt\', \'repayment\'' },
                        title: { type: 'STRING', description: 'Title or short description of transaction (e.g. Lunch, Uber, Salary)' },
                        accountId: { type: 'STRING', description: 'UUID publicId of the source/destination account' },
                        categoryId: { type: 'STRING', description: 'UUID publicId of the category (optional)' },
                        partyId: { type: 'STRING', description: 'UUID publicId of the party/contact (optional, required for debt or repayment types)' },
                        targetAccountId: { type: 'STRING', description: 'UUID publicId of target account (required for transfer type)' },
                        notes: { type: 'STRING', description: 'Optional extra notes' },
                        debtType: { type: 'STRING', description: 'Debt direction (optional, e.g. \'BORROWED\', \'LENT\' for type=\'debt\', or \'REPAY_OUT\', \'REPAY_IN\' for type=\'repayment\')' },
                        date: { type: 'STRING', description: 'Optional ISO date string, defaults to current time' },
                        confirmed: { type: 'BOOLEAN', description: 'Set to false to preview without creating. Set to true ONLY after user explicitly confirms.' }
                    },
                    required: ['amount', 'type', 'title', 'accountId', 'confirmed']
                }
            },
            {
                name: 'get_budgets',
                description: 'Get monthly budgets with progress (limit, spent, remaining, percent used) and summary totals. Use for budget questions.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        overBudgetOnly: { type: 'BOOLEAN', description: 'If true, return only categories that exceeded their budget' }
                    }
                }
            },
            {
                name: 'get_recurring',
                description: 'Get recurring transactions: subscriptions, bills, salary deposits, automatic payments. Includes summary of active monthly expense/income.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        activeOnly: { type: 'BOOLEAN', description: 'If true, return only active recurring items (default false)' },
                        type: { type: 'STRING', description: 'Filter by type: \'expense\' or \'income\'' }
                    }
                }
            },
            {
                name: 'get_formal_loans',
                description: 'Get formal bank loans (home, car, personal loan) with EMI, outstanding balance, bank name, and summary totals. Use for bank/EMI questions.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        activeOnly: { type: 'BOOLEAN', description: 'If true, return only active loans (default false)' }
                    }
                }
            },
            {
                name: 'get_split_events',
                description: 'Get list of all bill split events (groups) that the current user is part of (includes event name, status, created date, publicId).'
            },
            {
                name: 'get_split_event_details',
                description: 'Get detailed information for a specific bill split event including members, transactions, outstanding balances, and settlement breakdown.',
                parameters: {
                    type: 'OBJECT',
                    properties: {
                        eventId: { type: 'STRING', description: 'UUID publicId of the split event/group' }
                    },
                    required: ['eventId']
                }
            }
        ]
    }
]

const executeToolCall = async (call, userId, userPublicId) => {
    const { name, args = {} } = call

    if (name === 'get_accounts') {
        return await accountModel.findByUserId(userId)
    }
    if (name === 'get_categories') {
        return await categoryModel.findByUserId(userId)
    }
    if (name === 'get_parties') {
        return await partyModel.findByUserId(userId)
    }
    if (name === 'get_debts' || name === 'get_personal_debts') {
        const [debts, parties] = await Promise.all([
            loanModel.findAll(userId),
            partyModel.findByUserId(userId)
        ])
        return buildPersonalDebtResult(debts, parties, { activeOnly: args.activeOnly !== false })
    }
    if (name === 'get_total_debt_summary') {
        return await buildTotalDebtSummary(userId)
    }
    if (name === 'get_assets') {
        return await assetModel.findAll(userId)
    }
    if (name === 'get_net_worth') {
        return await databaseService.getNetWorthOverview(userId)
    }
    if (name === 'get_financial_totals') {
        return await databaseService.getTotals(userId)
    }
    if (name === 'get_spending_summary') {
        const { startDate, endDate } = getDateRangeForPeriod(args.period || 'this_month')
        return await databaseService.getReportSummary(userId, startDate, endDate)
    }
    if (name === 'get_spending_by_category') {
        const { startDate, endDate } = getDateRangeForPeriod(args.period || 'this_month')
        return await databaseService.getReportByCategory(userId, startDate, endDate, args.type || 'expense')
    }
    if (name === 'get_upcoming_bills') {
        return await recurringModel.findUpcoming(userId, args.limit || 5)
    }
    if (name === 'get_transactions') {
        return await transactionModel.findAll(userId, {
            search: args.search,
            type: args.type,
            limit: args.limit || 50
        })
    }
    if (name === 'add_transaction') {
        // The model may write the direction in lower case
        const debtType = args.debtType ? String(args.debtType).toUpperCase() : null
        if (!args.confirmed) {
            return {
                status: 'pending_confirmation',
                message: 'Transaction NOT created. Show these details to the user and ask them to confirm. Call add_transaction again with confirmed=true only after explicit user approval.',
                preview: {
                    amount: args.amount,
                    type: args.type,
                    title: args.title,
                    accountId: args.accountId,
                    categoryId: args.categoryId || null,
                    partyId: args.partyId || null,
                    targetAccountId: args.targetAccountId || null,
                    notes: args.notes || null,
                    debtType,
                    date: args.date || new Date().toISOString()
                }
            }
        }

        const payload = {
            ...args,
            userId,
            debtType,
            date: args.date ? dayjs(args.date).toDate() : new Date()
        }
        delete payload.confirmed

        const createResult = await databaseService.createTransaction(payload)
        logger.audit('TRANSACTION_ADDED', {
            userId: userPublicId,
            transactionId: createResult.transaction.publicId,
            source: 'ai_chat',
            amount: args.amount,
            type: args.type
        })

        return {
            success: true,
            transaction: createResult.transaction,
            updatedAccounts: createResult.updatedAccounts
        }
    }
    if (name === 'get_budgets') {
        const progress = await budgetService.getBudgetProgress(userId)
        return buildBudgetResult(progress, { overBudgetOnly: args.overBudgetOnly === true })
    }
    if (name === 'get_recurring') {
        const items = await recurringModel.findAll(userId)
        return buildRecurringResult(items, {
            activeOnly: args.activeOnly === true,
            type: args.type || null
        })
    }
    if (name === 'get_formal_loans') {
        const loans = await formalLoanModel.findAll(userId)
        return buildFormalLoanResult(loans, { activeOnly: args.activeOnly === true })
    }
    if (name === 'get_split_events') {
        return await splitEventModel.findByUserId(userPublicId)
    }
    if (name === 'get_split_event_details') {
        const eventId = args.eventId
        const event = await splitEventModel.findById(eventId)
        if (!event) throw new Error('Event not found')
        const members = await splitMemberModel.findByEventId(eventId)
        const isMember = event.admin === userPublicId || members.some((m) => m.user_id === userPublicId)
        if (!isMember) throw new Error('Not authorized to view this event')
        const transactions = await splitTransactionModel.findByEventId(eventId)
        const settlementData = await splitSettlementService.calculateSettlement(eventId)
        return { event, members, transactions, settlement: settlementData.settlements, settlementSummary: settlementData }
    }

    throw new Error(`Unknown tool: ${name}`)
}

export default {
    handleChat: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const userPublicId = req.authenticatedUser.publicId
            const { message, history = [] } = req.body
            const userRole = req.authenticatedUser.role || 'user'

            if (!message || typeof message !== 'string' || !message.trim()) {
                return httpError(next, new Error('Message is required'), req, 400)
            }

            const sanitizedMessage = message.trim().slice(0, MAX_MESSAGE_LENGTH)
            const sanitizedHistory = sanitizeHistory(history)

            const limit = 500
            const todayUsage = await aiUsageModel.getTodayUsage(userId)

            if (userRole !== 'admin' && todayUsage >= limit) {
                return httpResponse(req, res, 200, 'success', {
                    response: `You have reached your daily limit of ${limit} AI chat requests. Please try again tomorrow!`
                })
            }

            const { apiKey, model: modelName } = await aiConfigService.getGemini()
            if (!apiKey) {
                return httpResponse(req, res, 200, 'success', {
                    response: 'Hello! I am your AI Expense Assistant. To start chatting, an admin needs to add the AI key in the admin settings first.',
                    requiresApiKey: true
                })
            }

            const settings = await databaseService.findUserSettings(userId)
            const userLanguage = settings ? settings.language : 'en'
            const systemInstruction = getSystemInstruction(userLanguage)

            const genAI = new GoogleGenerativeAI(apiKey)
            const model = genAI.getGenerativeModel({
                model: modelName,
                systemInstruction: systemInstruction,
                tools: TOOLS
            })

            const geminiHistory = sanitizedHistory.map((h) => ({
                role: h.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: h.content }]
            }))

            geminiHistory.push({
                role: 'user',
                parts: [{ text: sanitizedMessage }]
            })

            const contentResult = await generateWithRetry(model, { contents: geminiHistory })
            let response = contentResult.response
            let functionCalls = response.functionCalls()

            let loopLimit = MAX_TOOL_ROUNDS
            while (functionCalls && functionCalls.length > 0 && loopLimit > 0) {
                loopLimit--
                const toolResults = []

                for (const call of functionCalls) {
                    const { name } = call
                    try {
                        const result = await executeToolCall(call, userId, userPublicId)
                        toolResults.push({
                            functionResponse: {
                                name,
                                response: { result }
                            }
                        })
                    } catch (err) {
                        toolResults.push({
                            functionResponse: {
                                name,
                                response: { error: err.message }
                            }
                        })
                    }
                }

                const candidateContent = response.candidates?.[0]?.content
                if (!candidateContent) break

                geminiHistory.push(candidateContent)
                geminiHistory.push({
                    role: 'user',
                    parts: toolResults
                })

                const nextResult = await generateWithRetry(model, { contents: geminiHistory })
                response = nextResult.response
                functionCalls = response.functionCalls()
            }

            const replyText = safeExtractReplyText(response)

            if (userRole !== 'admin') {
                await aiUsageModel.incrementUsage(userId)
            }

            return httpResponse(req, res, 200, 'success', {
                response: replyText
            })
        } catch (error) {
            if (error.status === 429 || (error.message && error.message.includes('429')) || (error.message && error.message.includes('Quota exceeded'))) {
                return httpResponse(req, res, 200, 'success', {
                    response: 'I am sorry, but your Gemini API key has exceeded its usage quota or rate limit. Please check your Google AI Studio billing details or try again later.'
                })
            }
            if (isGeminiBusy(error)) {
                return httpResponse(req, res, 200, 'success', {
                    response: 'The AI is busy right now. Please ask again in a few seconds.'
                })
            }
            return httpError(next, error, req, 500)
        }
    }
}
