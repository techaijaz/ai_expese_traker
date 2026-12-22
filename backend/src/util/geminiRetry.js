// Google answers 503 "high demand" now and then. One more try a moment later usually works.
export const isGeminiBusy = (error) =>
    error?.status === 503 || /\b503\b|overloaded|high demand|UNAVAILABLE/i.test(error?.message || '')

export async function generateWithRetry(model, request, wait = 1500) {
    try {
        return await model.generateContent(request)
    } catch (error) {
        if (!isGeminiBusy(error)) throw error
        await new Promise((resolve) => setTimeout(resolve, wait))
        return model.generateContent(request)
    }
}
