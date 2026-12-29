import Transport from 'winston-transport'
import pool from '../config/database.js'

export default class DatabaseTransport extends Transport {
    constructor(opts) {
        super(opts)
    }

    log(info, callback) {
        setImmediate(() => {
            this.emit('logged', info)
        })

        const { level, message, timestamp, stack, ...meta } = info
        
        // Prevent infinite loops if DB connection fails
        if (meta && meta.audit === 'DB_ERROR') {
            return callback()
        }

        const logData = {
            level: level || 'info',
            message: stack ? `${message}\n${stack}` : message || '',
            meta: JSON.stringify(meta || {})
        }

        pool.query('INSERT INTO system_logs (level, message, meta) VALUES (?, ?, ?)', [logData.level, logData.message, logData.meta])
            .catch(err => {
                // The logger itself failed, so it cannot report this to itself
                // eslint-disable-next-line no-console
                console.error('[DatabaseTransport] Failed to log to database:', err.message)
            })

        callback()
    }
}
