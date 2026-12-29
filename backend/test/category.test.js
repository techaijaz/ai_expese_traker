import { jest, describe, test, expect, beforeEach, afterAll } from '@jest/globals'
import request from 'supertest'
import app from '../src/app.js'
import databaseService from '../src/service/databaseService.js'
import quiker from '../src/util/quiker.js'
import pool from '../src/config/database.js'

describe('Category API', () => {
    let findUserSpy
    let verifyTokenSpy

    const mockUserA = { id: 'user-a', firstName: 'User', lastName: 'A', email: 'a@test.com', role: 'user' }

    beforeEach(() => {
        jest.clearAllMocks()
        findUserSpy = jest.spyOn(databaseService, 'findUserById')
        verifyTokenSpy = jest.spyOn(quiker, 'verifyToken')
    })

    afterAll(async () => {
        jest.restoreAllMocks()
        await pool.end()
    })

    const setupAuth = (user) => {
        verifyTokenSpy.mockReturnValue({ userId: user.id })
        findUserSpy.mockResolvedValue(user)
    }

    test('should preserve usage-weighted category order within each type group', async () => {
        setupAuth(mockUserA)
        jest.spyOn(databaseService, 'getCategoriesByUserId').mockResolvedValue([
            { publicId: 'cat-food', name: 'Food', type: 'EXPENSE', icon: 'Utensils' },
            { publicId: 'cat-rent', name: 'Rent', type: 'EXPENSE', icon: 'House' },
            { publicId: 'cat-salary', name: 'Salary', type: 'INCOME', icon: 'Banknote' },
            { publicId: 'cat-transfer', name: 'Transfer', type: 'TRANSFER', icon: 'Tag' }
        ])

        const response = await request(app).get('/api/v1/categories').set('Cookie', ['accessToken=mock-token'])

        expect(response.statusCode).toBe(200)
        expect(response.body.data.grouped.EXPENSE.map((c) => c.name)).toEqual(['Food', 'Rent'])
        expect(response.body.data.grouped.INCOME.map((c) => c.name)).toEqual(['Salary'])
    })
})
