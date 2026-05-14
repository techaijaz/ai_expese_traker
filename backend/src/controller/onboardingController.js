import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationOnboardingCompleteBody } from '../service/validationService.js'
import httpResponse from '../util/httpResponse.js'
import httpError from '../util/httpError.js'
import logger from '../util/logger.js'

const onboardingController = {
    /**
     * @swagger
     * /onboarding/complete:
     *   post:
     *     summary: Complete user onboarding
     *     tags: [Onboarding]
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/OnboardingComplete'
     *     responses:
     *       200:
     *         description: Onboarding completed successfully
     *       400:
     *         description: Validation error
     *       422:
     *         description: Validation error (Joi)
     */
    complete: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationOnboardingCompleteBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id

            // 0. Check if onboarding is already completed
            const currentUser = await databaseService.findUserById(userId)
            if (Number(currentUser.onboardingDone) === 1) {
                return httpResponse(req, res, 200, 'Onboarding already completed')
            }

            // 1. Setup everything atomically in databaseService
            await databaseService.setupOnboardingData(userId, value)

            logger.audit('ONBOARDING_COMPLETED', { userId: req.authenticatedUser.publicId, activateTrial: value.activateTrial })
            httpResponse(req, res, 200, 'Onboarding completed successfully')
        } catch (error) {
            // Check for specific error message from databaseService
            if (error.message.includes('CASH account is already active')) {
                return httpError(next, error, req, 400)
            }
            httpError(next, error, req, 500)
        }
    },

    /**
     * @swagger
     * /onboarding/skip:
     *   post:
     *     summary: Skip user onboarding
     *     tags: [Onboarding]
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Onboarding skipped successfully
     */
    skip: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id

            // 0. Check if onboarding is already completed
            const currentUser = await databaseService.findUserById(userId)
            if (Number(currentUser.onboardingDone) === 1) {
                return httpResponse(req, res, 200, 'Onboarding already completed')
            }

            // Set default data atomically (Empty data for skip)
            await databaseService.setupOnboardingData(userId, {})

            logger.audit('ONBOARDING_SKIPPED', { userId: req.authenticatedUser.publicId })
            httpResponse(req, res, 200, 'Onboarding skipped successfully')
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}

export default onboardingController
