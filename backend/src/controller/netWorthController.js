import databaseService from '../service/databaseService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import responseMessage from '../constant/responseMessage.js'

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
    }
}

export default netWorthController
