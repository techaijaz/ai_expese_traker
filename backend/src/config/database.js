import mysql from 'mysql2/promise'
import config from './config.js'

const pool = mysql.createPool({
    host: config.DB.HOST,
    port: config.DB.PORT,
    user: config.DB.USER,
    password: config.DB.PASSWORD,
    database: config.DB.NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    ssl: config.DB.SSL ? { rejectUnauthorized: true } : false
})

export default pool
