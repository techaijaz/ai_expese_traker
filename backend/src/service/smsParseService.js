import smsParserService from './smsParserService.js'
import { GoogleGenerativeAI } from '@google/generative-ai'
import config from '../config/config.js'

async function geminiParse(smsContent) {
    const apiKey = config.GEMINI_API_KEY
    if (!apiKey) return null

    try {
        const genAI = new GoogleGenerativeAI(apiKey)
        const model = genAI.getGenerativeModel({ model: config.GEMINI_MODEL || 'gemini-2.0-flash' })
        const prompt = `Extract the financial transaction details from the following SMS. 
Return ONLY a valid JSON object (no markdown, no extra text) with the following structure:
{
  "amount": number (positive),
  "type": "expense" or "income",
  "merchant": "string (name of person or store or merchant)",
  "bank_name": "string (name of the bank or card, e.g. HDFC, SBI)"
}
If it is not a financial transaction, return an empty object {}.
SMS Content: "${smsContent}"`

        const result = await model.generateContent(prompt)
        const text = result.response.text().trim().replace(/```json/g, '').replace(/```/g, '')
        const parsed = JSON.parse(text)
        if (parsed.amount && parsed.type) {
            return {
                amount: parsed.amount,
                type: parsed.type,
                merchant: parsed.merchant || 'Unknown',
                bank_name: parsed.bank_name || null,
            }
        }
    } catch (e) {
        console.error('AI Parsing Error', e)
    }
    return null
}

async function parseSms(sender, smsContent, parseMode = 'regex') {
    if (parseMode === 'ai') {
        const aiParsed = await geminiParse(smsContent)
        if (aiParsed) return aiParsed
        return smsParserService.parse(sender, smsContent)
    }
    return smsParserService.parse(sender, smsContent)
}

export default { parse: parseSms, geminiParse }
