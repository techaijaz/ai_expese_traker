import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import config from './config/config.js'
import router from './router/apiRouter.js'
import globalErrorHandler, { notFoundError } from './middleware/globalErrorHandler.js'
import compression from 'compression'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import swaggerUi from 'swagger-ui-express'
import swaggerSpec from './config/swagger.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
// Behind nginx the real client IP is in X-Forwarded-For; the rate limiter keys on req.ip.
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0)

// Middlewares
app.use(compression())
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ['\'self\''],
            scriptSrc: ['\'self\'', '\'unsafe-inline\'', 'https://accounts.google.com'],
            frameSrc: ['\'self\'', 'https://accounts.google.com'],
            connectSrc: ['\'self\'', 'https://accounts.google.com', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
            imgSrc: ['\'self\'', 'data:', 'https://*.googleusercontent.com'],
            styleSrc: ['\'self\'', '\'unsafe-inline\'', 'https://accounts.google.com', 'https://fonts.googleapis.com'],
            fontSrc: ['\'self\'', 'https://fonts.gstatic.com']
        }
    }
}))
app.use(cookieParser())
app.use(
    cors({
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH', 'HEAD'],
        origin: [config.FRONTEND_URL],
        credentials: true
    })
)
app.use(express.json({ limit: '10kb' }))
app.use(express.static(path.join(__dirname, '../', 'public')))

// Routes
app.use('/api/v1', router)
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec))

// Serve Frontend index.html for all non-API routes (SPA support)
app.get(/^\/(?!api\/|api-docs)/, (req, res) => {
    res.sendFile(path.join(__dirname, '../', 'public', 'index.html'))
})

// 404 Error handler
app.use(notFoundError)

// Global Error handler
app.use(globalErrorHandler)

export default app
