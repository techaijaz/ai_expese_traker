import { Router } from 'express'
import assetController from '../controller/assetController.js'
import authentication from '../middleware/authentication.js'

const router = Router()

router.route('/').post(authentication, assetController.createAsset).get(authentication, assetController.getAssets)

router.route('/rates').get(authentication, assetController.getRates).put(authentication, assetController.setRate)

router.route('/:id').patch(authentication, assetController.updateAsset).delete(authentication, assetController.deleteAsset)

export default router
