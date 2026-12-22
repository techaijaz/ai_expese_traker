import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'
import config from '../config/config.js'

// Keeps a secret readable only with AI_KEY_SECRET from the server's .env: a copy of the database alone is not enough.
// Stored as iv.tag.data in base64.
const keyFor = () => {
    if (!config.AI_KEY_SECRET) throw new Error('AI_KEY_SECRET is not set on the server, so a key cannot be stored.')
    return createHash('sha256').update(config.AI_KEY_SECRET).digest()
}

export default {
    seal: (text) => {
        const iv = randomBytes(12)
        const cipher = createCipheriv('aes-256-gcm', keyFor(), iv)
        const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()])
        return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64')).join('.')
    },

    open: (sealed) => {
        const [iv, tag, data] = sealed.split('.').map((part) => Buffer.from(part, 'base64'))
        const decipher = createDecipheriv('aes-256-gcm', keyFor(), iv)
        decipher.setAuthTag(tag)
        return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
    }
}
