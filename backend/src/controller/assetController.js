import databaseService from '../service/databaseService.js'
import { validateJoiSchema, validationAssetBody, validationUpdateAssetBody, validationIdParam } from '../service/validationService.js'
import httpError from '../util/httpError.js'
import httpResponse from '../util/httpResponse.js'
import logger from '../util/logger.js'

const mapAsset = (asset) => {
    if (!asset) return asset
    const { publicId, ...rest } = asset
    return { ...rest, id: publicId }
}

export default {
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
                initialValue: value.initialValue,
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
