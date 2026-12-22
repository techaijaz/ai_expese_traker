import { describe, test, expect, jest } from '@jest/globals'
import { generateWithRetry, isGeminiBusy } from '../src/util/geminiRetry.js'

const busy = Object.assign(new Error('[503 Service Unavailable] high demand'), { status: 503 })

describe('generateWithRetry', () => {
    test('retries once when Google is busy', async () => {
        const model = { generateContent: jest.fn().mockRejectedValueOnce(busy).mockResolvedValueOnce('ok') }
        expect(await generateWithRetry(model, {}, 0)).toBe('ok')
        expect(model.generateContent).toHaveBeenCalledTimes(2)
    })
    test('gives up after the second busy answer', async () => {
        const model = { generateContent: jest.fn().mockRejectedValue(busy) }
        await expect(generateWithRetry(model, {}, 0)).rejects.toBe(busy)
        expect(model.generateContent).toHaveBeenCalledTimes(2)
    })
    test('does not retry other errors', async () => {
        const bad = Object.assign(new Error('API key not valid'), { status: 400 })
        const model = { generateContent: jest.fn().mockRejectedValue(bad) }
        await expect(generateWithRetry(model, {}, 0)).rejects.toBe(bad)
        expect(model.generateContent).toHaveBeenCalledTimes(1)
    })
    test('recognises busy errors by status or text', () => {
        expect(isGeminiBusy({ status: 503 })).toBe(true)
        expect(isGeminiBusy(new Error('The model is overloaded'))).toBe(true)
        expect(isGeminiBusy(new Error('Quota exceeded'))).toBe(false)
    })
})
