import { describe, test, expect, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import pool from '../src/config/database.js'

describe('Base Routes', () => {
    test('GET / should serve the frontend (SPA index.html)', async () => {
        const response = await request(app).get('/')
        expect(response.statusCode).toBe(200)
        expect(response.type).toBe('text/html')
    })

    test('GET /api/v1/ should return 200 and API working message', async () => {
        const response = await request(app).get('/api/v1/')
        expect(response.statusCode).toBe(200)
        expect(response.body).toEqual({ message: 'API is working!' })
    })

    test('GET /non-existent-route falls back to the SPA', async () => {
        const response = await request(app).get('/non-existent-route')
        expect(response.statusCode).toBe(200)
        expect(response.type).toBe('text/html')
    })

    test('GET /api/v1/non-existent-route should return 404', async () => {
        const response = await request(app).get('/api/v1/non-existent-route')
        expect(response.statusCode).toBe(404)
        expect(response.body.success).toBe(false)
    })

    afterAll(async () => {
        await pool.end()
    })
})
