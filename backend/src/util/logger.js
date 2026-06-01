import { createLogger, format, transports } from 'winston'
import 'winston-daily-rotate-file'
import util from 'util'
import config from '../config/config.js'
import { EApplicationEnvionment } from '../constant/application.js'
import path from 'path'
import { fileURLToPath } from 'url'
import { blue, green, magenta, red, yellow } from 'colorette'
import DatabaseTransport from './dbTransport.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const coloriseLevel = (level) => {
    switch (level) {
        case 'ERROR':
            return red(level)
        case 'INFO':
            return blue(level)
        case 'WARN':
            return yellow(level)
        default:
            return level
    }
}

// Development console format
const consoleFormate = format.printf((info) => {
    const { level, message, timestamp, stack, ...meta } = info
    const customLevel = coloriseLevel(level.toUpperCase())
    const customTimestamp = green(timestamp)

    let customLog = `${customLevel} [${customTimestamp}] ${message}`

    if (stack) {
        customLog += `\n${red(stack)}`
    } else if (Object.keys(meta).length > 0) {
        const customMeta = util.inspect(meta, {
            showHidden: false,
            depth: null,
            colors: true
        })
        customLog += `\n ${magenta('META')} ${customMeta}`
    }

    return customLog
})

const consoleTransport = () => {
    const isDevelopment = config.ENV === EApplicationEnvionment.DEVELOPMENT

    return [
        new transports.Console({
            level: 'info',
            format: isDevelopment
                ? format.combine(format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), format.errors({ stack: true }), consoleFormate)
                : format.combine(format.timestamp(), format.errors({ stack: true }), format.json())
        })
    ]
}

const fileTransport = () => {
    const logFormat = format.combine(format.timestamp(), format.errors({ stack: true }), format.json())

    return [
        new transports.DailyRotateFile({
            filename: path.join(__dirname, '../../logs', `${config.ENV}-%DATE%.log`),
            datePattern: 'YYYY-MM-DD',
            zippedArchive: true,
            maxSize: '20m',
            maxFiles: '14d',
            level: 'info',
            format: logFormat
        }),
        new transports.DailyRotateFile({
            filename: path.join(__dirname, '../../logs', `${config.ENV}-error-%DATE%.log`),
            datePattern: 'YYYY-MM-DD',
            zippedArchive: true,
            maxSize: '20m',
            maxFiles: '14d',
            level: 'error',
            format: logFormat
        })
    ]
}

const dbTransport = () => {
    return [
        new DatabaseTransport({
            level: 'info'
        })
    ]
}

const logger = createLogger({
    level: 'info',
    defaultMeta: { service: 'js-backend-mysql' },
    transports: [
        ...dbTransport(),
        ...consoleTransport(),
        ...(config.ENV === EApplicationEnvionment.PRODUCTION ? [] : fileTransport())
    ]
})

// Audit helper for security/compliance logging
logger.audit = (action, meta = {}) => {
    logger.info(`AUDIT: ${action}`, {
        audit: true,
        ...meta,
        timestamp: new Date().toISOString()
    })
}

export default logger
