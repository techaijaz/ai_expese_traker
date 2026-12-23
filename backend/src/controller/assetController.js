import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationAssetBody, validationUpdateAssetBody, validationAssetRateBody, validationIdParam } from '../service/validationService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import logger from '../util/logger.js'

const mapAsset = (asset) => {
    if (!asset) return asset
    const { publicId, hasPurchase, ...rest } = asset
    return { ...rest, id: publicId, ...(hasPurchase === undefined ? {} : { hasPurchase: Boolean(hasPurchase) }) }
}

export default {
    /**
     * @openapi
     * /assets/rates:
     *   get:
     *     tags:
     *       - Assets
     *     summary: Today's gold and silver price per gram, one for each purity
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Rates retrieved successfully
     *   put:
     *     tags:
     *       - Assets
     *     summary: Set today's price for one purity and re-value its lots
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Rate saved
     *       422:
     *         description: Validation error
     */
    getRates: async (req, res, next) => {
        try {
            const rates = await databaseService.getAssetRates(req.authenticatedUser.id)
            httpResponse(req, res, 200, 'Rates retrieved successfully', rates)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    setRate: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationAssetRateBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)
            const result = await databaseService.setAssetRate(req.authenticatedUser.id, value)
            logger.audit('ASSET_RATE_SET', { userId: req.authenticatedUser.publicId, type: value.type, variety: value.variety })
            httpResponse(req, res, 200, 'Rate saved successfully', result)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /assets:
     *   post:
     *     tags:
     *       - Assets
     *     summary: Create a new asset
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Asset'
     *     responses:
     *       201:
     *         description: Asset created successfully
     *       422:
     *         description: Validation error
     */
    createAsset: async (req, res, next) => {
        try {
            const { error, value } = validateJoiSchema(validationAssetBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const asset = await databaseService.createAsset({
                ...value,
                userId,
                acquiredAt: value.acquiredAt || new Date(),
                description: value.description || null
            })

            logger.audit('ASSET_CREATED', { userId: req.authenticatedUser.publicId, assetId: asset.publicId, name: asset.name })

            httpResponse(req, res, 201, 'Asset created successfully', mapAsset(asset))
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /assets:
     *   get:
     *     tags:
     *       - Assets
     *     summary: Get all assets for current user
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Assets retrieved successfully
     */
    getAssets: async (req, res, next) => {
        try {
            const userId = req.authenticatedUser.id
            const assets = await databaseService.getAssetsByUserId(userId)
            httpResponse(req, res, 200, 'Assets retrieved successfully', assets.map(mapAsset))
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /assets/{id}:
     *   put:
     *     tags:
     *       - Assets
     *     summary: Update an asset
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/AssetUpdate'
     *     responses:
     *       200:
     *         description: Asset updated successfully
     *       404:
     *         description: Asset not found
     *       422:
     *         description: Validation error
     */
    updateAsset: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const { error, value } = validateJoiSchema(validationUpdateAssetBody, req.body)
            if (error) return httpError(next, new Error(error), req, 422)

            const userId = req.authenticatedUser.id
            const { id } = req.params

            const success = await databaseService.updateAsset(id, userId, value)
            if (!success) {
                return httpError(next, new Error('Asset not found'), req, 404)
            }

            const asset = await databaseService.findAssetById(id, userId)

            logger.audit('ASSET_UPDATED', { userId: req.authenticatedUser.publicId, assetId: id, updatedFields: Object.keys(value) })

            httpResponse(req, res, 200, 'Asset updated successfully', mapAsset(asset))
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /assets/{id}:
     *   delete:
     *     tags:
     *       - Assets
     *     summary: Delete an asset
     *     security:
     *       - cookieAuth: []
     *     parameters:
     *       - in: path
     *         name: id
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: Asset deleted successfully
     *       404:
     *         description: Asset not found
     *       422:
     *         description: Validation error
     */
    deleteAsset: async (req, res, next) => {
        try {
            const { error: paramError } = validateJoiSchema(validationIdParam, req.params)
            if (paramError) return httpError(next, new Error(paramError), req, 422)

            const userId = req.authenticatedUser.id
            const { id } = req.params

            const success = await databaseService.deleteAsset(id, userId)
            if (!success) {
                return httpError(next, new Error('Asset not found'), req, 404)
            }

            logger.audit('ASSET_DELETED', { userId: req.authenticatedUser.publicId, assetId: id })
            httpResponse(req, res, 200, 'Asset deleted successfully')
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
