import smsModel from '../model/smsModel.js'
import notificationModel from '../model/notificationModel.js'
import databaseService from '../service/databaseService.js'
import accountModel from '../model/accountModel.js'
import categoryModel from '../model/categoryModel.js'
import smsParserService from '../service/smsParserService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import logger from '../util/logger.js'

// Successful requests are not logged anywhere else, so this is the only way to see that a phone's SMS arrived.
// Never the SMS text: it holds account numbers.
const logSms = (userId, sender, outcome) => logger.info('SMS WEBHOOK', { userId, sender: sender || 'Unknown', outcome })

export default {
    handleWebhook: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { sender, smsContent } = req.body

            if (!smsContent) {
                return httpError(next, new Error('smsContent is required'), req, 400)
            }

            const settings = await databaseService.getSettingsByUserId(userId)
            const parseMode = settings?.smsParseMode || 'regex'

            const parsed = await smsParserService.parse(sender, smsContent, parseMode)

            if (!parsed?.amount) {
                logSms(userId, sender, 'ignored: not a transaction')
                return httpResponse(req, res, 200, 'SMS ignored (not parsed as transaction)')
            }

            if (await smsModel.hasRecentDuplicate(userId, smsContent)) {
                logSms(userId, sender, 'ignored: duplicate')
                return httpResponse(req, res, 200, 'SMS ignored (already received)')
            }

            const { amount: parsedAmount, type: parsedType, merchant } = parsed

            const smsRecord = await smsModel.create({
                userId,
                sender: sender || 'Unknown',
                smsContent,
                parsedAmount,
                parsedType,
                merchant: merchant || sender || 'Unknown',
                matchedAccountId: null
            })

            const messageObj = {
                pendingSmsId: smsRecord.publicId,
                amount: parsedAmount,
                type: parsedType,
                merchant: merchant || sender || 'Unknown',
                smsContent,
                parseMode,
            }

            await notificationModel.create({
                userId,
                title: 'New SMS Transaction Detected',
                message: JSON.stringify(messageObj),
                type: 'ACTION'
            })
            logSms(userId, sender, 'added')
            httpResponse(req, res, 201, 'SMS webhook processed successfully')
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    approveTransaction: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { publicId } = req.params
            const { categoryId } = req.body

            const sms = await smsModel.findById(publicId, userId)
            if (!sms) return httpError(next, new Error('Pending SMS not found'), req, 404)

            // The account comes from the SMS alone. The browser cannot choose one.
            const accounts = await accountModel.findByUserId(userId)
            const { account, last4, merchant, target } = smsParserService.describe(sms, accounts)
            if (!account) {
                const reason = last4 ? `No account ending ${last4}` : 'This SMS has no account digits'
                return httpError(next, new Error(reason), req, 400)
            }

            if (!account.isActive) return httpError(next, new Error(`${account.name} is inactive`), req, 400)

            const internalAccount = await accountModel.findByPublicIdInternal(account.publicId, userId)
            const targetAccount = target ? await accountModel.findByPublicIdInternal(target.publicId, userId) : null
            // A transfer to Gullak is not spending, so it carries no category
            const category = categoryId && !targetAccount ? await categoryModel.findByPublicIdInternal(categoryId, userId) : null

            if (!(await smsModel.claim(publicId, userId, 'APPROVED'))) {
                return httpError(next, new Error('This SMS is already settled'), req, 400)
            }

            try {
                await databaseService.createTransaction({
                    userId,
                    accountId: internalAccount.id,
                    categoryId: category?.id ?? null,
                    amount: sms.parsedAmount,
                    type: targetAccount ? 'transfer' : sms.parsedType,
                    ...(targetAccount && { targetAccountId: targetAccount.id }),
                    title: merchant,
                    notes: 'Imported from SMS',
                    date: sms.createdAt
                })
            } catch (error) {
                await smsModel.updateStatus(publicId, userId, 'PENDING')
                const status = error.message.startsWith('Insufficient') ? 400 : 500
                return httpError(next, error, req, status)
            }

            httpResponse(req, res, 200, 'Transaction approved and created', null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    rejectTransaction: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { publicId } = req.params

            if (!(await smsModel.claim(publicId, userId, 'REJECTED'))) {
                return httpError(next, new Error('This SMS is already settled'), req, 400)
            }

            httpResponse(req, res, 200, 'Transaction rejected', null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
