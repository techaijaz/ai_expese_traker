import { GoogleGenerativeAI } from '@google/generative-ai'
import config from '../config/config.js'
import smsModel from '../model/smsModel.js'
import notificationModel from '../model/notificationModel.js'
import databaseService from '../service/databaseService.js'
import accountModel from '../model/accountModel.js'
import categoryModel from '../model/categoryModel.js'
import socketService from '../service/socketService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'

export default {
    handleWebhook: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { sender, smsContent } = req.body

            if (!smsContent) {
                return httpError(next, new Error('smsContent is required'), req, 400)
            }

            const apiKey = config.GEMINI_API_KEY
            let parsedAmount = null
            let parsedType = null
            let merchant = null
            let bankName = null
            
            if (apiKey) {
                const genAI = new GoogleGenerativeAI(apiKey)
                const model = genAI.getGenerativeModel({ model: config.GEMINI_MODEL || 'gemini-1.5-flash' })
                const prompt = `Extract the financial transaction details from the following SMS. 
Return ONLY a valid JSON object (no markdown, no extra text) with the following structure:
{
  "amount": number (positive),
  "type": "expense" or "income",
  "merchant": "string (name of person or store or merchant)",
  "bank_name": "string (name of the bank or card, e.g. HDFC, SBI)"
}
If it is not a financial transaction, return an empty object {}.
SMS Content: "${smsContent}"`
                
                try {
                    const result = await model.generateContent(prompt)
                    const text = result.response.text().trim().replace(/```json/g, '').replace(/```/g, '')
                    const parsed = JSON.parse(text)
                    if (parsed.amount && parsed.type) {
                        parsedAmount = parsed.amount
                        parsedType = parsed.type
                        merchant = parsed.merchant || sender || 'Unknown'
                        bankName = parsed.bank_name || null
                    }
                } catch (e) {
                    console.error("AI Parsing Error", e)
                }
            }

            if (!parsedAmount) {
                return httpResponse(req, res, 200, 'SMS ignored (not parsed as transaction)')
            }

            // Attempt to match the bank account
            let matchedAccountId = null
            let matchedAccountName = null
            if (bankName) {
                const accounts = await accountModel.findByUserId(userId)
                if (accounts && accounts.length > 0) {
                    // Simple partial match case-insensitive
                    const match = accounts.find(a => a.name.toLowerCase().includes(bankName.toLowerCase()))
                    if (match) {
                        const internalAcc = await accountModel.findByPublicIdInternal(match.publicId, userId)
                        matchedAccountId = internalAcc.id
                        matchedAccountName = match.name
                    }
                }
            }

            const smsRecord = await smsModel.create({
                userId,
                sender: sender || 'Unknown',
                smsContent,
                parsedAmount,
                parsedType,
                merchant,
                matchedAccountId
            })

            const messageObj = {
                pendingSmsId: smsRecord.publicId,
                amount: parsedAmount,
                type: parsedType,
                merchant: merchant,
                smsContent: smsContent,
                accountName: matchedAccountName
            }

            const notificationData = await notificationModel.create({
                userId,
                title: 'New SMS Transaction Detected',
                message: JSON.stringify(messageObj),
                type: 'ACTION'
            })

            socketService.sendNotificationToUser(userId, notificationData)

            httpResponse(req, res, 201, 'SMS webhook processed successfully')
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    approveTransaction: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { publicId } = req.params
            const { accountId, categoryId } = req.body

            const sms = await smsModel.findById(publicId, userId)
            if (!sms) return httpError(next, new Error('Pending SMS not found'), req, 404)
            if (sms.status !== 'PENDING') return httpError(next, new Error('SMS is already ' + sms.status), req, 400)

            let internalAccountId = null
            if (accountId) {
                const account = await accountModel.findByPublicIdInternal(accountId, userId)
                if (!account) return httpError(next, new Error('Account not found'), req, 404)
                internalAccountId = account.id
            } else if (sms.matchedAccountId) {
                internalAccountId = sms.matchedAccountId
            } else {
                const accounts = await accountModel.findByUserId(userId)
                if (!accounts || accounts.length === 0) return httpError(next, new Error('No accounts found. Please create an account first.'), req, 400)
                const firstAccount = await accountModel.findByPublicIdInternal(accounts[0].publicId, userId)
                internalAccountId = firstAccount.id
            }
            
            let internalCategoryId = null
            if (categoryId) {
                const category = await categoryModel.findByPublicIdInternal(categoryId, userId)
                if (category) internalCategoryId = category.id
            }

            const transactionData = {
                userId,
                accountId: internalAccountId,
                categoryId: internalCategoryId,
                amount: sms.parsedAmount,
                type: sms.parsedType,
                title: sms.merchant,
                notes: 'Imported from SMS',
                date: new Date()
            }
            
            await databaseService.createTransaction(transactionData)
            await smsModel.updateStatus(publicId, userId, 'APPROVED')
            
            httpResponse(req, res, 200, 'Transaction approved and created', null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    rejectTransaction: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { publicId } = req.params

            const sms = await smsModel.findById(publicId, userId)
            if (!sms) return httpError(next, new Error('Pending SMS not found'), req, 404)

            await smsModel.updateStatus(publicId, userId, 'REJECTED')
            httpResponse(req, res, 200, 'Transaction rejected', null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
