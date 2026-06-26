import { Server } from 'socket.io'
import jwt from 'jsonwebtoken'
import config from '../config/config.js'

let io

export default {
    init: (server) => {
        io = new Server(server, {
            cors: {
                origin: config.FRONTEND_URL || 'http://localhost:5173',
                methods: ['GET', 'POST'],
                credentials: true
            }
        })

        // Middleware for authentication
        io.use((socket, next) => {
            const token = socket.handshake.auth.token || socket.handshake.headers['authorization']
            if (!token) {
                return next(new Error('Authentication error'))
            }

            try {
                // Token might be "Bearer <token>"
                const tokenString = token.startsWith('Bearer ') ? token.split(' ')[1] : token
                const decoded = jwt.verify(tokenString, config.JWT_SECRET)
                socket.userId = decoded.id // user's integer ID
                next()
            } catch (err) {
                next(new Error('Authentication error'))
            }
        })

        io.on('connection', (socket) => {
            // Join a room unique to this user
            socket.join(`user_${socket.userId}`)
            
            socket.on('disconnect', () => {
                // automatically leaves rooms
            })
        })
    },

    getIo: () => {
        if (!io) {
            throw new Error('Socket.io not initialized!')
        }
        return io
    },

    sendNotificationToUser: (userId, notificationData) => {
        if (io) {
            io.to(`user_${userId}`).emit('new_notification', notificationData)
        }
    }
}
