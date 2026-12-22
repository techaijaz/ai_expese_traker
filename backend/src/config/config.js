import dotenvFlow from 'dotenv-flow'

dotenvFlow.config()

export default {
    // General
    ENV: process.env.NODE_ENV,
    PORT: process.env.PORT || 8080,
    SERVER_URL: process.env.SERVER_URL,

    // Database
    DB: {
        HOST: process.env.DB_HOST,
        PORT: process.env.DB_PORT || 3306,
        USER: process.env.DB_USER,
        PASSWORD: process.env.DB_PASSWORD,
        NAME: process.env.DB_NAME,
        SSL: process.env.DB_SSL === 'true'
    },

    // Frontend
    FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3000',

    // Email service (Gmail SMTP via Nodemailer)
    EMAIL_SERVICE_API_KEY: process.env.EMAIL_SERVICE_API_KEY,
    EMAIL_USER: process.env.EMAIL_USER,
    EMAIL_PASS: process.env.EMAIL_PASS,
    EMAIL_FROM: process.env.EMAIL_FROM,
    EMAIL_HOST: process.env.EMAIL_HOST || 'smtp.gmail.com',
    EMAIL_PORT: process.env.EMAIL_PORT || 587,
    EMAIL_SECURE: process.env.EMAIL_SECURE === 'true',

    // Access Token
    ACCESS_TOKEN: {
        SECRET: process.env.ACCESS_TOKEN_SECRET,
        EXPIRY: 3600
    },

    // Refresh Token
    REFRESH_TOKEN: {
        SECRET: process.env.REFRESH_TOKEN_SECRET,
        EXPIRY: 3600 * 24 * 365
    },
    // Google Auth
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,

    // Gemini API
    // Encrypts the AI key an admin saves in the app. Without it the key from GEMINI_API_KEY below is used.
    AI_KEY_SECRET: process.env.AI_KEY_SECRET,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.0-flash'
}
