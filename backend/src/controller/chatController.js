import { GoogleGenerativeAI } from '@google/generative-ai'
import config from '../config/config.js'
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
import aiUsageModel from '../model/aiUsageModel.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import dayjs from 'dayjs'

const getSystemInstruction = (userLanguage) => {
    const langMap = {
        'en': 'English',
        'hi': 'Hindi'
    }
    const defaultLanguageName = langMap[userLanguage] || 'English'

    return `You are "AI Expense Assistant", a premium personal finance assistant.
You can help the user with:
- Tracking their expenses, income, transfers, and debts.
- Answering questions about their account balances, transactions, and total debt.
- Adding new transactions on their behalf.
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
6. Today's date context: The current timestamp is ${new Date().toISOString()}. Use this to resolve relative date queries (e.g. "yesterday", "this month", "last week").`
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
                name: 'get_debts',
                description: 'Get list of all informal loan/debt records (borrowed or lent with friends, family, etc.) for the current user (includes amount, type, interestRate, party, status, publicId).'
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
                description: 'Create a new transaction (expense, income, transfer, debt, or repayment) for the current user.',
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
                        date: { type: 'STRING', description: 'Optional ISO date string, defaults to current time' }
                    },
                    required: ['amount', 'type', 'title', 'accountId']
                }
            },
            {
                name: 'get_budgets',
                description: 'Get list of all budgets and monthly progress (limit, spent amount, remaining amount, percentage spent) for the current user.'
            },
            {
                name: 'get_recurring',
                description: 'Get list of all recurring transactions (automatic bills, subscriptions, salary deposits) for the current user (includes frequency, amount, status, start date, next due date).'
            },
            {
                name: 'get_formal_loans',
                description: 'Get list of all formal bank loans (e.g. Home, Car, Personal loans) of the current user (includes bankName, principal, interestRate, emiAmount, outstandingBalance, tenureMonths, status).'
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

export default {
    handleChat: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { message, history = [] } = req.body
            const userRole = req.authenticatedUser.role || 'user'
            const userPlan = req.authenticatedUser.plan || 'basic'

            if (!message) {
                return httpError(next, new Error('Message is required'), req, 400)
            }
            
            const limit = userPlan === 'pro' ? 500 : 50
            const todayUsage = await aiUsageModel.getTodayUsage(userId)
            
            if (userRole !== 'admin' && todayUsage >= limit) {
                return httpResponse(req, res, 200, 'success', {
                    response: `You have reached your daily limit of ${limit} AI chat requests for the ${userPlan.toUpperCase()} plan. Upgrade or try again tomorrow!`
                })
            }

            const apiKey = config.GEMINI_API_KEY
            if (!apiKey) {
                return httpResponse(req, res, 200, 'success', {
                    response: 'Hello! I am your AI Expense Assistant. To start chatting, please configure your `GEMINI_API_KEY` in the backend `.env` file first.',
                    requiresApiKey: true
                })
            }

            const settings = await databaseService.findUserSettings(userId)
            const userLanguage = settings ? settings.language : 'en'
            const systemInstruction = getSystemInstruction(userLanguage)

            const genAI = new GoogleGenerativeAI(apiKey)
            const model = genAI.getGenerativeModel({
                model: config.GEMINI_MODEL || 'gemma-4-26b-a4b-it',
                systemInstruction: systemInstruction,
                tools: TOOLS
            })

            // Format history for Gemini API
            const geminiHistory = []
            
            // Build historical context
            for (const h of history) {
                geminiHistory.push({
                    role: h.role === 'assistant' ? 'model' : 'user',
                    parts: [{ text: h.content }]
                })
            }

            // Append the new message
            geminiHistory.push({
                role: 'user',
                parts: [{ text: message }]
            })

            const contentResult = await model.generateContent({ contents: geminiHistory })
            let response = contentResult.response
            let functionCalls = response.functionCalls()

            // Handle function calls loop
            let loopLimit = 5
            while (functionCalls && functionCalls.length > 0 && loopLimit > 0) {
                loopLimit--
                const toolResults = []

                for (const call of functionCalls) {
                    const { name, args } = call
                    let result

                    try {
                        if (name === 'get_accounts') {
                            result = await accountModel.findByUserId(userId)
                        } else if (name === 'get_categories') {
                            result = await categoryModel.findByUserId(userId)
                        } else if (name === 'get_parties') {
                            result = await partyModel.findByUserId(userId)
                        } else if (name === 'get_debts') {
                            result = await loanModel.findAll(userId)
                        } else if (name === 'get_transactions') {
                            const filters = {
                                search: args.search,
                                type: args.type,
                                limit: args.limit || 50
                            }
                            result = await transactionModel.findAll(userId, filters)
                        } else if (name === 'add_transaction') {
                            const payload = {
                                ...args,
                                userId,
                                date: args.date ? dayjs(args.date).toDate() : new Date()
                            }
                            const createResult = await databaseService.createTransaction(payload)
                            result = {
                                success: true,
                                transaction: createResult.transaction,
                                updatedAccounts: createResult.updatedAccounts
                            }
                        } else if (name === 'get_budgets') {
                            result = await budgetService.getBudgetProgress(userId)
                        } else if (name === 'get_recurring') {
                            result = await recurringModel.findAll(userId)
                        } else if (name === 'get_formal_loans') {
                            result = await formalLoanModel.findAll(userId)
                        } else if (name === 'get_split_events') {
                            const userPublicId = req.authenticatedUser.publicId
                            result = await splitEventModel.findByUserId(userPublicId)
                        } else if (name === 'get_split_event_details') {
                            const userPublicId = req.authenticatedUser.publicId
                            const eventId = args.eventId
                            const event = await splitEventModel.findById(eventId)
                            if (!event) throw new Error('Event not found')
                            const members = await splitMemberModel.findByEventId(eventId)
                            const isMember = event.admin === userPublicId || members.some((m) => m.user_id === userPublicId)
                            if (!isMember) throw new Error('Not authorized to view this event')
                            const transactions = await splitTransactionModel.findByEventId(eventId)
                            const settlementData = await splitSettlementService.calculateSettlement(eventId)
                            result = { event, members, transactions, settlement: settlementData.settlements, settlementSummary: settlementData }
                        }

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

                // Append model's generation that called the function
                geminiHistory.push(response.candidates[0].content)
                // Append the response from the function call
                geminiHistory.push({
                    role: 'user',
                    parts: toolResults
                })

                // Generate next chunk of response
                const nextResult = await model.generateContent({ contents: geminiHistory })
                response = nextResult.response
                functionCalls = response.functionCalls()
            }

            const replyText = response.text()
            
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
            return httpError(next, error, req, 500)
        }
    }
}
