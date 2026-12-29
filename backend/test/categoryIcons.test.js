import { describe, test, expect } from '@jest/globals'
import fs from 'fs'
import { CATEGORY_ICONS, EMOJI_TO_ICON } from '../src/util/categoryIcons.js'
import { validationCategoryBody, validationUpdateCategoryBody } from '../src/service/validationService.js'

describe('Category icons', () => {
    test('a category takes an icon name, nothing else', () => {
        expect(validationCategoryBody.validate({ name: 'Food', type: 'EXPENSE', icon: 'Utensils' }).error).toBeUndefined()
        expect(validationCategoryBody.validate({ name: 'Food', type: 'EXPENSE', icon: null }).error).toBeUndefined()
        expect(validationCategoryBody.validate({ name: 'Food', type: 'EXPENSE', icon: '🍔' }).error).toBeDefined()
        expect(validationUpdateCategoryBody.validate({ icon: 'NotAnIcon' }).error).toBeDefined()
    })

    test('every old emoji maps to an icon the picker offers', () => {
        for (const name of Object.values(EMOJI_TO_ICON)) expect(CATEGORY_ICONS).toContain(name)
    })

    test('migration 030 maps every old emoji the same way and falls back to Tag', () => {
        const sql = fs.readFileSync(new URL('../migrations/030_category_icon_names.sql', import.meta.url), 'utf8')
        for (const [emoji, name] of Object.entries(EMOJI_TO_ICON)) expect(sql).toContain(`WHEN '${emoji}' THEN '${name}'`)
        expect(sql).toContain('ELSE \'Tag\'')
    })
})
