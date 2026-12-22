import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server'
import { isoBase64URL } from '@simplewebauthn/server/helpers'
import config from '../config/config.js'

// The passkey belongs to the website's address, so these come from FRONTEND_URL.
const site = () => {
    const url = new URL(config.FRONTEND_URL)
    return { rpID: url.hostname, origin: url.origin }
}

const deviceLockService = {
    registrationOptions: (user) =>
        generateRegistrationOptions({
            rpName: 'Capistat',
            rpID: site().rpID,
            userName: user.email,
            userDisplayName: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email,
            userID: new TextEncoder().encode(String(user.id)),
            attestationType: 'none',
            // the phone's own screen lock: fingerprint, face, PIN or pattern
            authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'discouraged', userVerification: 'required' }
        }),

    // Returns what to store, or null when the answer does not check out.
    verifyRegistration: async ({ response, challenge }) => {
        const { origin, rpID } = site()
        const result = await verifyRegistrationResponse({ response, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true })
        if (!result.verified) return null
        const { credential } = result.registrationInfo
        return {
            credentialId: credential.id,
            publicKey: isoBase64URL.fromBuffer(credential.publicKey),
            counter: credential.counter,
            transports: (credential.transports || response.response?.transports || []).join(',')
        }
    },

    authenticationOptions: (lock) =>
        generateAuthenticationOptions({
            rpID: site().rpID,
            userVerification: 'required',
            allowCredentials: [{ id: lock.credentialId, transports: lock.transports ? lock.transports.split(',') : undefined }]
        }),

    // Returns the new counter, or null when the answer does not check out.
    verifyAuthentication: async ({ response, challenge, lock }) => {
        const { origin, rpID } = site()
        const result = await verifyAuthenticationResponse({
            response,
            expectedChallenge: challenge,
            expectedOrigin: origin,
            expectedRPID: rpID,
            requireUserVerification: true,
            credential: {
                id: lock.credentialId,
                publicKey: isoBase64URL.toBuffer(lock.publicKey),
                counter: lock.counter,
                transports: lock.transports ? lock.transports.split(',') : undefined
            }
        })
        return result.verified ? result.authenticationInfo.newCounter : null
    }
}

export default deviceLockService
