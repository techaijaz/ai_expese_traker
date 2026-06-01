import subscriptionModel from '../model/subscriptionModel.js'
import adminModel from '../model/adminModel.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import responseMessage from '../constant/responseMessage.js'

export default {
    submitManualPayment: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { plan, period, transactionId, evidence } = req.body

            if (!plan || !period || !transactionId) {
                return httpError(next, new Error('Missing required fields'), req, 400)
            }

            await subscriptionModel.submitManualPayment(userId, { plan, period, transactionId, evidence })
            
            httpResponse(req, res, 201, responseMessage.SUCCESS, { message: 'Payment submitted successfully' })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    getConfig: async (req, res, next) => {
        try {
            const settings = await adminModel.getSystemSettings()
            const config = {
                gateway: settings.activePaymentGateway || 'manual',
                razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
                stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
                manualPaymentInfo: settings.manualPaymentInfo || {}
            }
            httpResponse(req, res, 200, responseMessage.SUCCESS, config)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
