import { GoogleGenerativeAI } from '@google/generative-ai'
import config from '../config/config.js'
import logger from '../util/logger.js'
import secretBox from '../util/secretBox.js'
import appSettingsModel from '../model/appSettingsModel.js'

const KEY = 'ai_gemini_key'
const MODEL = 'ai_gemini_model'
const DEFAULT_MODEL = 'gemini-2.0-flash'

const KEY_FORMAT = /^[A-Za-z0-9._-]{20,200}$/
const MODEL_FORMAT = /^[A-Za-z0-9._:/-]{1,80}$/

// A reason an admin can act on; the raw message may name the model or the key.
const friendly = (error) => {
    const text = String(error?.message || error)
    if (/API key not valid|API_KEY_INVALID|\b401\b|\b403\b|PERMISSION_DENIED/i.test(text)) return 'Google did not accept this key. Check that it is a Gemini key from Google AI Studio.'
    if (/\b404\b|not found|not supported/i.test(text)) return 'This model name was not found for this key. Check the spelling.'
    if (/\b429\b|quota|rate limit/i.test(text)) return 'This key has reached its quota or rate limit. Try again later.'
    if (/\b503\b|overloaded|unavailable|high demand/i.test(text)) return 'Google says this model is busy right now. Try again, or pick another model.'
    return 'The test did not work. Check the key and the model name.'
}

// What a save has made: the key (sealed) and the model name. When nothing is saved the server's .env values are used.
const saved = async () => {
    try {
        return await appSettingsModel.getMany([KEY, MODEL])
    } catch (error) {
        logger.error('AI_SETTINGS_UNREADABLE', { meta: error.message })
        return {}
    }
}

const aiConfigService = {
    /** The key and model every AI feature uses: what an admin saved, else the server's .env. */
    getGemini: async () => {
        const row = await saved()
        let apiKey = null
        if (row[KEY]) {
            try {
                apiKey = secretBox.open(row[KEY])
            } catch (error) {
                logger.error('AI_KEY_UNREADABLE', { meta: 'The saved AI key cannot be opened: AI_KEY_SECRET changed or the value is damaged.' })
            }
        }
        return {
            apiKey: apiKey || config.GEMINI_API_KEY || null,
            model: row[MODEL] || config.GEMINI_MODEL || DEFAULT_MODEL,
            source: apiKey ? 'admin' : 'env'
        }
    },

    /** What the admin page shows. Never the key itself, only its last four characters. */
    status: async () => {
        const { apiKey, model, source } = await aiConfigService.getGemini()
        return { provider: 'Gemini', model, source, hasKey: Boolean(apiKey), keyEnd: apiKey ? apiKey.slice(-4) : null, canSave: Boolean(config.AI_KEY_SECRET) }
    },

    /** Checks a key and model by asking for a tiny answer. Falls back to what is in use for a part left out. */
    test: async ({ apiKey, model }) => {
        const current = await aiConfigService.getGemini()
        const key = apiKey || current.apiKey
        const name = model || current.model
        if (!key) return { ok: false, message: 'There is no key to test yet.' }
        if (!KEY_FORMAT.test(key)) return { ok: false, message: 'This does not look like an API key (letters, digits, . - and _ only).' }
        if (!MODEL_FORMAT.test(name)) return { ok: false, message: 'The model name has characters it should not have.' }
        const started = Date.now()
        try {
            const generator = new GoogleGenerativeAI(key).getGenerativeModel({ model: name })
            await generator.generateContent({ contents: [{ role: 'user', parts: [{ text: 'Reply with the single word OK.' }] }], generationConfig: { maxOutputTokens: 64 } })
            return { ok: true, ms: Date.now() - started, model: name, looksLikeGemini: /^(AIza|AQ\.)/.test(key) }
        } catch (error) {
            return { ok: false, message: friendly(error) }
        }
    },

    /** Saves after a passing test. A missing key keeps the one in use and only changes the model. */
    save: async ({ apiKey, model }) => {
        if (!config.AI_KEY_SECRET) return { ok: false, status: 503, message: 'AI_KEY_SECRET is not set on the server, so a key cannot be saved yet.' }
        const checked = await aiConfigService.test({ apiKey, model })
        if (!checked.ok) return { ...checked, status: 422 }
        if (apiKey) await appSettingsModel.set(KEY, secretBox.seal(apiKey))
        await appSettingsModel.set(MODEL, model)
        return { ok: true }
    },

    /** Goes back to the server's .env values. */
    remove: async () => {
        await appSettingsModel.remove([KEY, MODEL])
    }
}

export default aiConfigService
