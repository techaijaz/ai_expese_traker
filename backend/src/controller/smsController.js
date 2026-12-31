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

// When the phone says the SMS arrived. A time that cannot be right (not a date, in the future, over a week old) is
// dropped, not refused: the phone treats a refusal as final, and the SMS is still worth taking.
const MAX_AGE_MS = 7 * 24 * 3600 * 1000
const SKEW_MS = 5 * 60 * 1000
const receivedTime = (value) => {
    if (value === undefined || value === null || value === '') return null
    const date = new Date(typeof value === 'number' ? value : String(value))
    const age = Date.now() - date.getTime()
    if (Number.isNaN(age) || age < -SKEW_MS || age > MAX_AGE_MS) return null
    return new Date(Math.floor(date.getTime() / 1000) * 1000) // the column keeps whole seconds, and a repeat must match it
}

const settled = () => Object.assign(new Error('This SMS is already settled'), { clientStatus: 400 })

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

            const { amount: parsedAmount, type: parsedType, merchant } = parsed
            const receivedAt = receivedTime(req.body.receivedAt)

            // The SMS and its notification are saved together or not at all. A SMS without a notification would be
            // invisible, and the phone's retry would then be taken for a repeat.
            const added = await databaseService.inUserTransaction(userId, async (connection) => {
                if (await smsModel.hasRecentDuplicate(userId, smsContent, receivedAt, connection)) return false

                const smsRecord = await smsModel.create({
                    userId,
                    sender: sender || 'Unknown',
                    smsContent,
                    parsedAmount,
                    parsedType,
                    merchant: merchant || sender || 'Unknown',
                    matchedAccountId: null,
                    receivedAt
                }, connection)

                await notificationModel.create({
                    userId,
                    title: 'New SMS Transaction Detected',
                    message: JSON.stringify({
                        pendingSmsId: smsRecord.publicId,
                        amount: parsedAmount,
                        type: parsedType,
                        merchant: merchant || sender || 'Unknown',
                        smsContent,
                        parseMode,
                    }),
                    type: 'ACTION'
                }, connection)
                return true
            })

            if (!added) {
                logSms(userId, sender, 'ignored: duplicate')
                return httpResponse(req, res, 200, 'SMS ignored (already received)')
            }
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

            // Settling and booking are one transaction: if the entry is refused or anything fails, the SMS is
            // pending again by itself, and two taps cannot both book it.
            try {
                await databaseService.inUserTransaction(userId, async (connection) => {
                    if (!(await smsModel.claim(publicId, userId, 'APPROVED', connection))) throw settled()
                    await databaseService.createTransaction({
                        userId,
                        accountId: internalAccount.id,
                        categoryId: category?.id ?? null,
                        amount: sms.parsedAmount,
                        type: targetAccount ? 'transfer' : sms.parsedType,
                        ...(targetAccount && { targetAccountId: targetAccount.id }),
                        title: merchant,
                        notes: 'Imported from SMS',
                        date: sms.receivedAt ?? sms.createdAt
                    }, connection)
                })
            } catch (error) {
                const status = error.clientStatus || (error.message.startsWith('Insufficient') ? 400 : 500)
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
