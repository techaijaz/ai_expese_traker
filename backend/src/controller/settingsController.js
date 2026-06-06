import databaseService from '../service/databaseService.js'
import logger from '../util/logger.js'
import { validateJoiSchema, validationSettingsBody } from '../service/validationService.js'
import httpResponse from '../util/httpResponse.js'
import httpError from '../util/httpError.js'
import responseMessage from '../constant/responseMessage.js'

export default {
    /**
     * @openapi
     * /user-settings:
     *   get:
     *     tags:
     *       - Settings
     *     summary: Get user settings
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Settings retrieved successfully
     */
    getSettings: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            let settings = await databaseService.getSettingsByUserId(userId)

            if (!settings) {
                settings = await databaseService.createSettings(userId)
                logger.info(`Settings initialized for existing user: ${userId}`)
            }

            httpResponse(req, res, 200, responseMessage.SUCCESS, settings)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /user-settings:
     *   put:
     *     tags:
     *       - Settings
     *     summary: Update user settings
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Settings'
     *     responses:
     *       200:
     *         description: Settings updated successfully
     *       422:
     *         description: Validation error
     */
    updateSettings: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const { error, value } = validateJoiSchema(validationSettingsBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userUpdates = {}
            if (value.country !== undefined) {
                userUpdates.country = value.country
                delete value.country
            }
            if (value.timezone !== undefined) {
                userUpdates.timezone = value.timezone
                delete value.timezone
            }

            if (Object.keys(userUpdates).length > 0) {
                await databaseService.updateUser(userId, userUpdates)
            }

            let settings = await databaseService.updateSettings(userId, value)
            
            if (!settings) {
                await databaseService.createSettings(userId)
                settings = await databaseService.updateSettings(userId, value)
            }
            if (!settings) settings = {}

            // Attach user fields back to settings response so the frontend updates properly
            if (userUpdates.country) settings.country = userUpdates.country
            if (userUpdates.timezone) settings.timezone = userUpdates.timezone

            logger.audit('SETTINGS_UPDATED', { userId, updatedFields: Object.keys(req.body) })
            httpResponse(req, res, 200, 'Settings updated successfully', settings)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
