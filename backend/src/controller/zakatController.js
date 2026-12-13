import httpResponse from '../util/httpResponse.js'
import httpError from '../util/httpError.js'
import responseMessage from '../constant/responseMessage.js'
import zakatService from '../service/zakatService.js'
import { validateJoiSchema, validationZakatRulesBody, validationZakatPaymentBody, validationIdParam } from '../service/validationService.js'

const bad = (next, req, error) => httpError(next, new Error(error), req, 422)

export default {
    getZakat: async (req, res, next) => {
        try {
            httpResponse(req, res, 200, responseMessage.SUCCESS, await zakatService.getZakat(req.authenticatedUser.id))
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },
    saveRules: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationZakatRulesBody, req.body)
            if (error) return bad(next, req, error)
            await zakatService.saveRules(req.authenticatedUser.id, value)
            httpResponse(req, res, 200, responseMessage.SUCCESS, await zakatService.getZakat(req.authenticatedUser.id))
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },
    addPayment: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationZakatPaymentBody, req.body)
            if (error) return bad(next, req, error)
            await zakatService.addPayment(req.authenticatedUser.id, value)
            httpResponse(req, res, 201, responseMessage.SUCCESS, await zakatService.getZakat(req.authenticatedUser.id))
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },
    deletePayment: async (req, res, next) => {
        try {
            const { error } = validateJoiSchema(validationIdParam, req.params)
            if (error) return bad(next, req, error)
            const ok = await zakatService.deletePayment(req.authenticatedUser.id, req.params.id)
            if (!ok) return httpError(next, new Error('Payment not found'), req, 404)
            httpResponse(req, res, 200, responseMessage.SUCCESS, await zakatService.getZakat(req.authenticatedUser.id))
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
