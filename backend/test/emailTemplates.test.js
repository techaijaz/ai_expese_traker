import { describe, test, expect } from '@jest/globals'
import config from '../src/config/config.js'
import { accountVerificationTemplate, welcomeTemplate, passwordResetTemplate, passwordChangedTemplate } from '../src/view/emailTemplates.js'

const URL = 'https://app.example.com/x'
const cases = [
    ['verify', accountVerificationTemplate('Aarav', URL), 'Verify email'],
    ['welcome', welcomeTemplate('Aarav', URL), 'Open dashboard'],
    ['reset', passwordResetTemplate('Aarav', URL), 'Reset password'],
    ['changed', passwordChangedTemplate('Aarav', URL), 'Reset password']
]

describe('email templates', () => {
    test.each(cases)('%s uses the shared logo, CTA link and brand colours', (_n, html, cta) => {
        expect(html).toContain(`${config.FRONTEND_URL}/logo-mark.png`)
        expect(html).toContain(`href="${URL}"`)
        expect(html).toContain(cta)
        expect(html).toContain('#f07a28')
        expect(html).not.toMatch(/\p{Extended_Pictographic}/u)
    })

    test('reset link states the real 15 minute expiry', () => {
        expect(passwordResetTemplate('Aarav', URL)).toContain('15 minutes')
    })

    test('names are HTML-escaped', () => {
        expect(welcomeTemplate('<script>x</script>', URL)).not.toContain('<script>x')
    })
})
