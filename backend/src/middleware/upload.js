import fs from 'fs'
import multer from 'multer'
import path from 'path'
import { fileURLToPath } from 'url'
import httpError from '../util/httpError.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const IMAGE_EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' }

// Disk storage — saves to public/uploads/avatars/<unique-name>
const AVATAR_DIR = process.env.AVATAR_DIR || path.join(__dirname, '../../public/uploads/avatars')

const avatarStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        // a fresh server (the Docker image does not ship public/) has no folder yet
        fs.mkdir(AVATAR_DIR, { recursive: true }, (err) => cb(err, AVATAR_DIR))
    },
    filename: (req, file, cb) => {
        // from the checked type, not the sender's name: "x.html" sent as an image would be served as a page
        const ext = IMAGE_EXTENSIONS[file.mimetype]
        // unique name: userId-timestamp.ext
        const unique = `${req.authenticatedUser.id}-${Date.now()}${ext}`
        cb(null, unique)
    }
})

// Only allow image MIME types
const imageFilter = (req, file, cb) => {
    if (Object.hasOwn(IMAGE_EXTENSIONS, file.mimetype)) {
        cb(null, true)
    } else {
        httpError(cb, new Error('Only JPEG, PNG, WebP, or GIF images are allowed'), req, 400)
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
