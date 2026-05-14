import httpResponse from '../util/httpResponse.js'
import responseMessage from '../constant/responseMessage.js'
import httpError from '../util/httpError.js'
import quiker from '../util/quiker.js'

export default {
    /**
     * @openapi
     * /self:
     *   get:
     *     tags:
     *       - Health
     *     summary: API Self Check
     *     description: Simple endpoint to verify if the API is reachable.
     *     responses:
     *       200:
     *         description: API is working
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 success:
     *                   type: boolean
     *                 message:
     *                   type: string
     */
    self: (req, res, next) => {
        try {
            httpResponse(req, res, 200, responseMessage.SUCCESS, null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },
    /**
     * @openapi
     * /health:
     *   get:
     *     tags:
     *       - Health
     *     summary: System Health Check
     *     description: Detailed health status of the application and system.
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Health status retrieved
     */
    health: (req, res, next) => {
        try {
            const healthData = {
                application: quiker.getApplicationHealth(),
                system: quiker.getSystemHealth(),
                timeStamp: Date.now()
            }
            httpResponse(req, res, 200, responseMessage.SUCCESS, healthData)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
