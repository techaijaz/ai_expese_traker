import multer from 'multer'
import path from 'path'
import { fileURLToPath } from 'url'
import AppError from '../util/AppError.js'
import httpError from '../util/httpError.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Disk storage — saves to public/uploads/avatars/<unique-name>
const avatarStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../../public/uploads/avatars'))
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase()
        // unique name: userId-timestamp.ext
        const unique = `${req.authenticatedUser.id}-${Date.now()}${ext}`
        cb(null, unique)
    }
})

// Only allow image MIME types
const imageFilter = (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    if (allowed.includes(file.mimetype)) {
        cb(null, true)
    } else {
        cb(new AppError('Only JPEG, PNG, WebP, or GIF images are allowed', 400), false)
    }
}

const upload = multer({
    storage: avatarStorage,
    fileFilter: imageFilter,
    limits: { fileSize: 2 * 1024 * 1024 } // 2 MB
}).single('avatar')

export const uploadAvatar = (req, res, next) => {
    upload(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                return httpError(next, new Error('File size too large. Max 2MB allowed'), req, 400)
            }
            return httpError(next, err, req, 400)
        } else if (err) {
            return httpError(next, err, req, err.statusCode || 400)
        }
        next()
    })
}
