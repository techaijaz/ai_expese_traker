import databaseService from '../service/databaseService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import responseMessage from '../constant/responseMessage.js'
import outlookService from '../service/outlookService.js'
import netWorthAiService from '../service/netWorthAiService.js'

const netWorthController = {
    getNetWorth: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const netWorthData = await databaseService.getNetWorthOverview(userId)
            httpResponse(req, res, 200, responseMessage.SUCCESS, netWorthData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },
    getNetWorthHistory: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const history = await databaseService.getNetWorthHistory(userId)
            httpResponse(req, res, 200, responseMessage.SUCCESS, history)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },
    getOutlook: async (req, res, next) => {
        try {
            const outlook = await outlookService.getOutlook(req.authenticatedUser.id, req.query.extra, { saving: req.query.saving, returnPct: req.query.ret })
            httpResponse(req, res, 200, responseMessage.SUCCESS, outlook)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },
    analyze: async (req, res, next) => {
        try {
            const result = await netWorthAiService.analyze(req.authenticatedUser)
            httpResponse(req, res, 200, responseMessage.SUCCESS, result)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}

export default netWorthController
