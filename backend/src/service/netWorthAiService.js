import { GoogleGenerativeAI } from '@google/generative-ai'
import config from '../config/config.js'
import aiUsageModel from '../model/aiUsageModel.js'
import databaseService from './databaseService.js'
import outlookService from './outlookService.js'

const DAILY_LIMIT = 500

/** Whether this person may use the net worth AI. Free for everyone today; a paid plan would be checked here and nowhere else. */
export const canUseNetWorthAi = () => true

/**
 * The facts the AI sees: totals, the goal and the debts by kind and rate.
 * No names, no account or loan names, no email, nothing that says who the person is.
 */
export const factsFor = (outlook, overview) => ({
    netWorth: overview.netWorth,
    youOwn: overview.totalAssets + overview.receivables,
    youOwe: overview.totalLiabilities,
    parts: {
        moneyInAccounts: overview.liquidAssets,
        investments: overview.investments,
        physicalAssets: overview.physicalAssets,
        owedToYou: overview.receivables,
        bankLoans: overview.breakdown.formalLoans,
        creditCards: overview.breakdown.creditCardDebt,
        overdrawn: overview.overdrawn,
        owedToPeople: overview.breakdown.informalDebt
    },
    goalPctPerYear: outlook.goalPct,
    realPace: outlook.pace.status === 'ready' ? { pctPerYear: outlook.pace.pct, basedOnMonths: outlook.pace.months } : null,
    debts: (outlook.debtPlan?.order || []).map((d) => ({ kind: d.kind, balance: d.balance, ratePctPerYear: d.apr, rateIsAssumed: d.assumed })),
    investmentsBelowWhatWasPutIn: outlook.watch.find((w) => w.key === 'investments-below')?.amount || 0
})

export const buildPrompt = (facts, language) => `You are a careful personal-finance assistant for a person in India. Amounts are in rupees.
Use only the facts below. Do not invent numbers, products or returns. Never promise a result.
Write in ${language === 'hi' ? 'simple Hindi (Devanagari)' : 'plain English'}.
Reply with ONLY a JSON object, no markdown: {"summary": "one or two sentences on where they stand against their goal", "tips": [{"title": "short", "body": "one or two sentences"}, ...exactly three]}
Rank the tips by what would help most. Say when a rate is assumed.
Facts: ${JSON.stringify(facts)}`

const asAnalysis = (parsed) => {
    const tips = Array.isArray(parsed?.tips) ? parsed.tips.slice(0, 3).map((t) => ({ title: String(t?.title || ''), body: String(t?.body || '') })) : []
    return parsed?.summary && tips.length > 0 ? { summary: String(parsed.summary), tips } : null
}

/**
 * Reads the model's reply as { summary, tips }. Some models think aloud before answering, with braces in it,
 * so the JSON is looked for from the end: the last object that reads as an answer wins.
 * A reply with no such object is null, never shown raw.
 */
export const readReply = (text) => {
    const raw = String(text)
    const starts = [...raw.matchAll(/\{/g)].map((m) => m.index).reverse()
    const ends = [...raw.matchAll(/\}/g)].map((m) => m.index).reverse()
    for (const s of starts) {
        for (const e of ends) {
            if (e <= s) break
            try {
                const found = asAnalysis(JSON.parse(raw.slice(s, e + 1)))
                if (found) return found
            } catch {
                // not a whole object from here to there; try a shorter one
            }
        }
    }
    return null
}

const netWorthAiService = {
    /** Returns { analysis } or { message } when the person cannot use it right now. */
    analyze: async (user) => {
        if (!canUseNetWorthAi(user)) return { message: 'AI analysis is not part of your plan.' }

        const isAdmin = user.role === 'admin'
        if (!isAdmin && (await aiUsageModel.getTodayUsage(user.id)) >= DAILY_LIMIT) {
            return { message: `You have reached your daily limit of ${DAILY_LIMIT} AI requests. Please try again tomorrow!` }
        }
        if (!config.GEMINI_API_KEY) return { message: 'AI is not set up on this server yet.' }

        const [overview, outlook, settings] = await Promise.all([
            databaseService.getNetWorthOverview(user.id),
            outlookService.getOutlook(user.id),
            databaseService.findUserSettings(user.id)
        ])
        const prompt = buildPrompt(factsFor(outlook, overview), settings?.language)

        const model = new GoogleGenerativeAI(config.GEMINI_API_KEY).getGenerativeModel({
            model: config.GEMINI_MODEL || 'gemini-2.0-flash',
            generationConfig: { responseMimeType: 'application/json' }
        })
        let result
        try {
            result = await model.generateContent(prompt)
        } catch (error) {
            // A busy or out-of-quota AI is something to wait out, not a server fault
            if (/\b429\b|quota|rate limit|overloaded|\b503\b|unavailable/i.test(String(error?.message))) return { message: 'The AI is busy right now. Please try again in a little while.' }
            throw error
        }
        let used = null
        if (!isAdmin) {
            await aiUsageModel.incrementUsage(user.id)
            used = await aiUsageModel.getTodayUsage(user.id)
        }
        const analysis = readReply(result.response.text())
        if (!analysis) return { message: 'The AI gave an answer that could not be read. Please try again.', used, limit: isAdmin ? null : DAILY_LIMIT }
        return { analysis, used, limit: isAdmin ? null : DAILY_LIMIT }
    }
}

export default netWorthAiService
