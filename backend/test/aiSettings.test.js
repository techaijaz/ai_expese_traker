import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import { GoogleGenerativeAI } from '@google/generative-ai'
import app from '../src/app.js'
import config from '../src/config/config.js'
import pool from '../src/config/database.js'
import databaseService from '../src/service/databaseService.js'
import aiConfigService from '../src/service/aiConfigService.js'
import aiUsageModel from '../src/model/aiUsageModel.js'
import appSettingsModel from '../src/model/appSettingsModel.js'
import secretBox from '../src/util/secretBox.js'
import quiker from '../src/util/quiker.js'
import { aiRateLimiter, aiTestRateLimiter } from '../src/config/rateLimiter.js'

const KEY = 'AIzaSyTESTKEY1234567890abcd'
const ENV_KEY = 'envkeyenvkeyenvkeyenvkey00'
const admin = { id: 7, publicId: 'uuid-7', email: 'a@example.com', role: 'admin', isAccountConfirmed: 1 }
let user = admin

const signedIn = (req) => req.set('Cookie', ['accessToken=x'])
const asksGoogle = (generateContent) => jest.spyOn(GoogleGenerativeAI.prototype, 'getGenerativeModel').mockReturnValue({ generateContent })

beforeEach(async () => {
    jest.restoreAllMocks()
    user = admin
    jest.spyOn(databaseService, 'findUserById').mockImplementation(async () => user)
    jest.spyOn(quiker, 'verifyToken').mockReturnValue({ userId: 7 })
    config.AI_KEY_SECRET = 'a-long-test-secret'
    config.GEMINI_API_KEY = ENV_KEY
    config.GEMINI_MODEL = 'env-model'
    await aiTestRateLimiter.delete('7')
    await aiRateLimiter.delete('7')
})
afterAll(() => pool.end())

const nothingSaved = () => jest.spyOn(appSettingsModel, 'getMany').mockResolvedValue({})
const savedKey = (model = 'saved-model') => jest.spyOn(appSettingsModel, 'getMany').mockResolvedValue({ ai_gemini_key: secretBox.seal(KEY), ai_gemini_model: model })

describe('only an admin can touch the AI settings', () => {
    test.each([
        ['get', '/api/v1/admin/ai-settings'],
        ['put', '/api/v1/admin/ai-settings'],
        ['post', '/api/v1/admin/ai-settings/test'],
        ['delete', '/api/v1/admin/ai-settings']
    ])('%s is refused for an ordinary user', async (method, url) => {
        user = { ...admin, role: 'user' }
        const set = jest.spyOn(appSettingsModel, 'set').mockResolvedValue()
        const remove = jest.spyOn(appSettingsModel, 'remove').mockResolvedValue()

        const res = await signedIn(request(app)[method](url)).send({ apiKey: KEY, model: 'm' })

        expect(res.statusCode).toBe(403)
        expect(set).not.toHaveBeenCalled()
        expect(remove).not.toHaveBeenCalled()
    })
})

describe('which key and model are used', () => {
    test('what an admin saved wins over the .env', async () => {
        savedKey()
        expect(await aiConfigService.getGemini()).toEqual({ apiKey: KEY, model: 'saved-model', source: 'admin' })
    })

    test('with nothing saved the .env values are used', async () => {
        nothingSaved()
        expect(await aiConfigService.getGemini()).toEqual({ apiKey: ENV_KEY, model: 'env-model', source: 'env' })
    })

    test('a saved key that cannot be opened falls back to the .env instead of failing', async () => {
        jest.spyOn(appSettingsModel, 'getMany').mockResolvedValue({ ai_gemini_key: 'not.a.sealed.value', ai_gemini_model: 'saved-model' })
        const got = await aiConfigService.getGemini()
        expect(got.apiKey).toBe(ENV_KEY)
        expect(got.source).toBe('env')
    })

    test('a database that cannot be read falls back to the .env', async () => {
        jest.spyOn(appSettingsModel, 'getMany').mockRejectedValue(new Error('down'))
        expect((await aiConfigService.getGemini()).apiKey).toBe(ENV_KEY)
    })
})

describe('what the admin page can see', () => {
    test('the status carries the last four characters of the key and never the key', async () => {
        savedKey()
        const res = await signedIn(request(app).get('/api/v1/admin/ai-settings'))

        expect(res.statusCode).toBe(200)
        expect(res.body.data).toMatchObject({ provider: 'Gemini', model: 'saved-model', source: 'admin', hasKey: true, keyEnd: 'abcd', canSave: true })
        expect(JSON.stringify(res.body)).not.toContain(KEY)
        expect(JSON.stringify(res.body)).not.toContain(KEY.slice(0, 12))
    })
})

describe('saving', () => {
    test('a key that works is stored sealed, and the model with it', async () => {
        nothingSaved()
        asksGoogle(jest.fn().mockResolvedValue({}))
        const set = jest.spyOn(appSettingsModel, 'set').mockResolvedValue()

        const res = await signedIn(request(app).put('/api/v1/admin/ai-settings')).send({ apiKey: KEY, model: 'gemini-2.5-flash' })

        expect(res.statusCode).toBe(200)
        const calls = Object.fromEntries(set.mock.calls)
        expect(calls.ai_gemini_model).toBe('gemini-2.5-flash')
        expect(calls.ai_gemini_key).not.toContain(KEY)
        expect(secretBox.open(calls.ai_gemini_key)).toBe(KEY)
    })

    test('a key that does not work is refused and nothing is stored', async () => {
        nothingSaved()
        asksGoogle(jest.fn().mockRejectedValue(new Error('[400 Bad Request] API key not valid. Please pass a valid API key.')))
        const set = jest.spyOn(appSettingsModel, 'set').mockResolvedValue()

        const res = await signedIn(request(app).put('/api/v1/admin/ai-settings')).send({ apiKey: KEY, model: 'gemini-2.5-flash' })

        expect(res.statusCode).toBe(422)
        expect(res.body.message).toMatch(/Gemini key from Google AI Studio/)
        expect(set).not.toHaveBeenCalled()
    })

    test('leaving the key out changes only the model and tests with the key in use', async () => {
        savedKey()
        const generate = jest.fn().mockResolvedValue({})
        const model = asksGoogle(generate)
        const set = jest.spyOn(appSettingsModel, 'set').mockResolvedValue()

        const res = await signedIn(request(app).put('/api/v1/admin/ai-settings')).send({ model: 'another-model' })

        expect(res.statusCode).toBe(200)
        expect(set.mock.calls).toEqual([['ai_gemini_model', 'another-model']])
        expect(model).toHaveBeenCalledWith({ model: 'another-model' })
    })

    test('a model name with odd characters is refused before Google is asked', async () => {
        nothingSaved()
        const model = asksGoogle(jest.fn())
        const res = await signedIn(request(app).put('/api/v1/admin/ai-settings')).send({ apiKey: KEY, model: 'bad model; drop' })

        expect(res.statusCode).toBe(422)
        expect(model).not.toHaveBeenCalled()
    })

    test('a key with odd characters is refused', async () => {
        nothingSaved()
        const res = await signedIn(request(app).put('/api/v1/admin/ai-settings')).send({ apiKey: 'has spaces in it and more', model: 'm' })
        expect(res.statusCode).toBe(422)
    })

    test('without AI_KEY_SECRET on the server nothing can be saved', async () => {
        config.AI_KEY_SECRET = undefined
        nothingSaved()
        const set = jest.spyOn(appSettingsModel, 'set').mockResolvedValue()

        const res = await signedIn(request(app).put('/api/v1/admin/ai-settings')).send({ apiKey: KEY, model: 'm' })

        expect(res.statusCode).toBe(503)
        expect(res.body.message).toMatch(/AI_KEY_SECRET/)
        expect(set).not.toHaveBeenCalled()
    })
})

describe('testing without saving', () => {
    test('reports a working key with the time it took', async () => {
        nothingSaved()
        asksGoogle(jest.fn().mockResolvedValue({}))
        const res = await signedIn(request(app).post('/api/v1/admin/ai-settings/test')).send({ apiKey: KEY, model: 'm' })

        expect(res.statusCode).toBe(200)
        expect(res.body.data).toMatchObject({ ok: true, model: 'm', looksLikeGemini: true })
        expect(res.body.data.ms).toEqual(expect.any(Number))
    })

    test('says a key from another provider does not look like a Gemini key', async () => {
        nothingSaved()
        asksGoogle(jest.fn().mockResolvedValue({}))
        const res = await signedIn(request(app).post('/api/v1/admin/ai-settings/test')).send({ apiKey: 'sk-proj-abcdefghijklmnopqrstuvwxyz', model: 'm' })
        expect(res.body.data.looksLikeGemini).toBe(false)
    })

    test.each([
        ['a missing model', '[404 Not Found] models/x is not found', /model name was not found/],
        ['a busy model', '[503 Service Unavailable] This model is currently experiencing high demand.', /busy right now/],
        ['a used-up quota', '[429 Too Many Requests] quota exceeded', /quota or rate limit/]
    ])('explains %s in plain words', async (_name, message, expected) => {
        nothingSaved()
        asksGoogle(jest.fn().mockRejectedValue(new Error(message)))
        const res = await signedIn(request(app).post('/api/v1/admin/ai-settings/test')).send({ apiKey: KEY, model: 'm' })

        expect(res.body.data.ok).toBe(false)
        expect(res.body.data.message).toMatch(expected)
    })

    test('never repeats Google’s raw message, which can name the key', async () => {
        nothingSaved()
        asksGoogle(jest.fn().mockRejectedValue(new Error(`strange failure for key=${KEY}`)))
        const res = await signedIn(request(app).post('/api/v1/admin/ai-settings/test')).send({ apiKey: KEY, model: 'm' })
        expect(JSON.stringify(res.body)).not.toContain(KEY)
    })
})

describe('removing', () => {
    test('clears both saved values and answers with the .env values now in use', async () => {
        nothingSaved()
        const remove = jest.spyOn(appSettingsModel, 'remove').mockResolvedValue()

        const res = await signedIn(request(app).delete('/api/v1/admin/ai-settings'))

        expect(remove).toHaveBeenCalledWith(['ai_gemini_key', 'ai_gemini_model'])
        expect(res.body.data).toMatchObject({ source: 'env', model: 'env-model', keyEnd: ENV_KEY.slice(-4) })
    })
})

describe('the secret box', () => {
    test('gives back what was put in, and different text each time', () => {
        const a = secretBox.seal(KEY)
        expect(secretBox.open(a)).toBe(KEY)
        expect(secretBox.seal(KEY)).not.toBe(a)
    })

    test('does not open with another secret', () => {
        const sealed = secretBox.seal(KEY)
        config.AI_KEY_SECRET = 'a-different-secret'
        expect(() => secretBox.open(sealed)).toThrow()
    })
})

describe('requests per minute', () => {
    test('the 21st AI chat request in a minute is turned away, the first 20 are not', async () => {
        jest.spyOn(aiUsageModel, 'getTodayUsage').mockResolvedValue(0)
        jest.spyOn(aiConfigService, 'getGemini').mockResolvedValue({ apiKey: null, model: 'm', source: 'env' })

        const codes = []
        for (let i = 0; i < 21; i++) {
            const res = await signedIn(request(app).post('/api/v1/chat')).send({ message: 'hello' })
            codes.push(res.statusCode)
        }

        expect(codes.slice(0, 20).every((code) => code === 200)).toBe(true)
        expect(codes[20]).toBe(429)
    })

    test('the sixth try of the test or save button in a minute is turned away', async () => {
        nothingSaved()
        asksGoogle(jest.fn().mockResolvedValue({}))

        const codes = []
        for (let i = 0; i < 6; i++) {
            const res = await signedIn(request(app).post('/api/v1/admin/ai-settings/test')).send({ apiKey: KEY, model: 'm' })
            codes.push(res.statusCode)
        }

        expect(codes.slice(0, 5).every((code) => code === 200)).toBe(true)
        expect(codes[5]).toBe(429)
    })
})
