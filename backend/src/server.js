import config from './config/config.js'
import app from './app.js'
import logger from './util/logger.js'
import databaseService from './service/databaseService.js'
import { initRateLimiter } from './config/rateLimiter.js'
import { initRecurringJob } from './job/recurringJob.js'

import http from 'http'
import socketService from './service/socketService.js'

const httpServer = http.createServer(app)
socketService.init(httpServer)

const server = httpServer.listen(config.PORT, () => {
    logger.info('APPLICATION STARTED', {
        meta: {
            PORT: config.PORT,
            SERVER_URL: config.SERVER_URL
        }
    })
})

;(async () => {
    try {
        const connection = await databaseService.connect()

        logger.info('DATABASE CONNECTION', {
            meta: {
                CONNECTION_NAME: connection.options.database
            }
        })

        initRateLimiter(connection)
        logger.info('RATE LIMITER INITIATE')

        initRecurringJob()
        logger.info('RECURRING JOB INITIATE')
    } catch (error) {
        logger.error('APPLICATION START ERROR', { meta: error })
        server.close(() => {
            process.exit(1)
        })
    }
})()
