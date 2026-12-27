import httpResponse from '../util/httpResponse.js'
import { ZipArchive } from 'archiver'
import toCsv from '../util/toCsv.js'
import { PassThrough } from 'stream'
import responseMessage from '../constant/responseMessage.js'
import httpError from '../util/httpError.js'
import {
    validateJoiSchema,
    validationLoginBody,
    validationRegisterBody,
    validationForgotPasswordBody,
    validationResetPasswordBody,
    validationChangePasswordBody,
    validationConfirmationParam,
    validationConfirmationQuery,
    validationGoogleLoginBody,
    validationResendVerificationBody,
    validationHardResetBody
} from '../service/validationService.js'
import { OAuth2Client } from 'google-auth-library'
import quiker from '../util/quiker.js'
import databaseService from '../service/databaseService.js'
import { EUserRole } from '../constant/userConstant.js'

import emailService from '../service/emailService.js'
import { accountVerificationTemplate, welcomeTemplate, passwordResetTemplate, passwordChangedTemplate } from '../view/emailTemplates.js'
import logger from '../util/logger.js'
import config from '../config/config.js'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc.js'
import { EApplicationEnvionment } from '../constant/application.js'
import { cookieOptions, issueLockedSession } from '../util/authCookies.js'
import deviceLockModel from '../model/deviceLockModel.js'
dayjs.extend(utc)

/**
 * @openapi
 * tags:
 *   name: Users
 *   description: User authentication and management
 */

// The stored refresh token is still good if it is signed for this user, was issued with today's lifetime and has
// more than a day left. Every device then shares it, so a login on one never signs another out.
const reusableRefreshToken = (user) => {
    if (!user.refreshToken) return null
    try {
        const { userId, iat, exp } = quiker.verifyToken(user.refreshToken, config.REFRESH_TOKEN.SECRET)
        const secondsLeft = exp - Math.floor(Date.now() / 1000)
        return userId === user.id && exp - iat >= config.REFRESH_TOKEN.EXPIRY && secondsLeft > 86400 ? { token: user.refreshToken, secondsLeft } : null
    } catch {
        return null
    }
}

// Issues an access token and the user's refresh token. A password change passes rotate to end every other session.
export const startSession = async (res, user, updates, rotate = false) => {
    // a new refresh token for everyone also ends every browser's app lock
    if (rotate) await deviceLockModel.removeByUser(user.id)
    // * generate tokens
    const accessToken = quiker.genrateToken({ userId: user.id, role: user.role }, config.ACCESS_TOKEN.SECRET, config.ACCESS_TOKEN.EXPIRY)
    const reused = rotate ? null : reusableRefreshToken(user)
    const refreshToken = reused?.token ?? quiker.genrateToken({ userId: user.id, role: user.role }, config.REFRESH_TOKEN.SECRET, config.REFRESH_TOKEN.EXPIRY)

    await databaseService.updateUser(user.id, reused ? updates : { ...updates, refreshToken })

    // * cookie options
    const DOMAIN = quiker.getDomainFromUrl(config.SERVER_URL)
    const cookieOptions = {
        path: '/api/v1',
        sameSite: 'lax',
        maxAge: 1000 * config.ACCESS_TOKEN.EXPIRY,
        httpOnly: true,
        secure: config.ENV === EApplicationEnvionment.PRODUCTION
    }

    if (DOMAIN !== 'localhost') {
        cookieOptions.domain = DOMAIN
    }

    res.cookie('accessToken', accessToken, cookieOptions).cookie('refreshToken', refreshToken, {
        ...cookieOptions,
        maxAge: 1000 * (reused?.secondsLeft ?? config.REFRESH_TOKEN.EXPIRY)
    })
    return { accessToken, refreshToken }
}

// Renews the access token of a browser that has the app lock on. Returns it, or null when this is not such a token.
const lockedRefresh = async (res, refreshToken) => {
    let claims
    try {
        claims = quiker.verifyToken(refreshToken, config.REFRESH_TOKEN.SECRET)
    } catch {
        return null
    }
    if (!claims.lockId) return null
    const lock = await deviceLockModel.findById(claims.lockId)
    if (!lock || Number(lock.userId) !== Number(claims.userId)) return null
    const accessToken = quiker.genrateToken({ userId: claims.userId, role: claims.role, lockId: lock.id }, config.ACCESS_TOKEN.SECRET, config.ACCESS_TOKEN.EXPIRY)
    res.cookie('accessToken', accessToken, cookieOptions(config.ACCESS_TOKEN.EXPIRY))
    return accessToken
}

// The app lock belongs to the browser, not the sign-in: a browser that still holds its locked refresh token keeps its lock
// when the person signs in again. Returns that lock, or null.
const lockOfThisBrowser = async (req, user) => {
    try {
        const { userId, lockId } = quiker.verifyToken(req.cookies?.refreshToken, config.REFRESH_TOKEN.SECRET)
        if (!lockId || Number(userId) !== Number(user.id)) return null
        const lock = await deviceLockModel.findById(lockId)
        return lock && Number(lock.userId) === Number(user.id) ? lock : null
    } catch {
        return null
    }
}

const sendAuthResponse = async (req, res, user, loginMethod) => {
    const session = await startSession(res, user, { lastLoginAt: dayjs().utc().toDate() })
    let { accessToken } = session
    const { refreshToken } = session

    // the password just proved who this is, so the lock starts unlocked, as when it is first turned on
    const lock = await lockOfThisBrowser(req, user)
    if (lock) {
        await deviceLockModel.unlock(lock.id, lock.counter)
        accessToken = issueLockedSession(res, user, lock.id)
    }

    // * fetch context data (accounts, categories, settings) to reduce frontend requests
    const [settings, accounts, categoriesList] = await Promise.all([
        databaseService.findUserSettings(user.id),
        databaseService.getAccountsByUserId(user.id),
        databaseService.getCategoriesByUserId(user.id)
    ])

    const groupedCategories = (categoriesList || []).reduce((acc, cat) => {
        const mappedCat = { ...cat, id: cat.publicId }
        if (!acc[mappedCat.type]) acc[mappedCat.type] = []
        acc[mappedCat.type].push(mappedCat)
        return acc
    }, { INCOME: [], EXPENSE: [], TRANSFER: [] })

    return httpResponse(req, res, 200, responseMessage.SUCCESS, {
        accessToken,
        refreshToken,
        ...(lock && { deviceLock: { idleSeconds: lock.idleSeconds } }),
        accounts: (accounts || []).map(({ id: _id, userId: _userId, isDeleted: _isDeleted, ...rest }) => ({
            ...rest,
            id: rest.publicId
        })),
        categories: groupedCategories,
        user: {
            id: user.publicId,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            avatar: user.avatar,
            timezone: user.timezone,
            country: user.country,
            consent: Number(user.consent) === 1 ? 1 : 0,
            setBasicDetails: Number(user.setBasicDetails) === 1 ? 1 : 0,
            lastLoginAt: user.lastLoginAt,
            preferences: user.preferences,
            onboardingDone: Number(user.onboardingDone) === 1 ? 1 : 0,
            isVerified: Number(user.isAccountConfirmed) === 1 ? 1 : 0,
            role: user.role || 'user',
            googleId: user.googleId || null,
            hasPassword: Number(user.hasPassword) === 1 ? 1 : 0,
            loginMethod: loginMethod,
            settings: settings ? (({ id: _id, userId: _userId, ...s }) => s)(settings) : null
        }
    })
}

export default {
    /**
     * @openapi
     * /users/register:
     *   post:
     *     tags: [Users]
     *     summary: Register a new user
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [firstName, lastName, email, password, consent]
     *             properties:
     *               firstName:
     *                 type: string
     *               lastName:
     *                 type: string
     *               email:
     *                 type: string
     *                 format: email
     *               phone:
     *                 type: string
     *               password:
     *                 type: string
     *               consent:
     *                 type: integer
     *     responses:
     *       201:
     *         description: User registered successfully
     *       422:
     *         description: Validation error
     */
    register: async (req, res, _next) => {
        try {
            const { body } = req

            // * body validation
            const { error, value } = validateJoiSchema(validationRegisterBody, body)
            if (error) {
                return httpError(_next, new Error(error), req, 422)
            }

            // * Extract fields
            const { firstName, lastName, phone, email, password } = value

            let countryCode = null
            let internationalNumber = null

            // * phone number parsing and validation (Optional)
            if (phone) {
                const parsed = quiker.parsePhoneNumber(phone.startsWith('+') ? phone : '+' + phone)
                countryCode = parsed.countryCode
                internationalNumber = parsed.internationalNumber

                if (!countryCode || !internationalNumber) {
                    return httpError(_next, new Error(responseMessage.INCORECT_PHONE_NUMBER), req, 422)
                }
            }

            // * check if user already exist using
            const user = await databaseService.findUserByEmail(email)
            if (user) {
                return httpError(_next, new Error(responseMessage.ALREADY_EXIST('User', email)), req, 422)
            }
            // * encrypt password
            const encryptedPassword = await quiker.hashedPassword(password)
            const token = quiker.generateRandumId()
            const code = quiker.generateOtp(6)

            // * create user (Flattened Payload)
            const payload = {
                firstName,
                lastName,
                email,
                phoneNumber: internationalNumber,
                isAccountConfirmed: 0,
                accountConfirmationToken: token,
                accountConfirmationCode: code,
                passwordResetToken: null,
                passwordResetExpiry: null,
                refreshToken: null,
                lastLoginAt: null,
                role: EUserRole.USER,
                password: encryptedPassword,
                hasPassword: 1,
                consent: 1
            }
            // * create user
            const newUser = await databaseService.registerUser(payload)

            logger.audit('USER_REGISTERED', { userId: newUser.publicId, email, ip: req.ip })

            // * send verification email (professional HTML template)
            const confirmationalURL = `${config.FRONTEND_URL}/confirmation/${token}?code=${code}`
            const to = [email]
            const subject = 'Verify your Capistat account'
            const htmlBody = accountVerificationTemplate(firstName, confirmationalURL)

            emailService.sendEmail(to, subject, htmlBody).catch((error) => logger.error('EMAIL_SERVICE', { meta: error }))

            httpResponse(req, res, 201, responseMessage.SUCCESS, { id: newUser.publicId, email: newUser.email, role: newUser.role })
        } catch (error) {
            httpError(_next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/confirmation/{token}:
     *   get:
     *     tags: [Users]
     *     summary: Confirm user account
     *     parameters:
     *       - in: path
     *         name: token
     *         required: true
     *         schema: { type: string, format: uuid }
     *       - in: query
     *         name: code
     *         required: true
     *         schema: { type: string }
     *     responses:
     *       200:
     *         description: Account confirmed successfully
     *       422:
     *         description: Invalid token or code
     */
    confirmation: async (req, res, _next) => {
        try {
            const { params, query } = req

            // * validation
            const { error: paramError } = validateJoiSchema(validationConfirmationParam, params)
            if (paramError) return httpError(_next, new Error(paramError), req, 422)

            const { error: queryError } = validateJoiSchema(validationConfirmationQuery, query)
            if (queryError) return httpError(_next, new Error(queryError), req, 422)

            // * confirm user by token and code
            const user = await databaseService.findUserByConfirmationTokenAndCode(params.token, query.code)
            if (!user) {
                return httpError(_next, new Error(responseMessage.INVALID_ACCOUNT_CONFIRMATION_TOKEN_OR_CODE), req, 422)
            }

            //  * account is already confirmed
            if (Number(user.isAccountConfirmed) === 1) {
                return httpResponse(req, res, 200, responseMessage.USER_ALREADY_VERIFIED)
            }

            // * confirm user
            await databaseService.updateUser(user.id, {
                isAccountConfirmed: 1
            })
            logger.audit('USER_CONFIRMED', { userId: user.publicId, email: user.email })
            // * send welcome email after successful confirmation
            const to = [user.email]
            const subject = 'Welcome to Capistat'
            const dashboardUrl = `${config.FRONTEND_URL}/dashboard`
            const htmlBody = welcomeTemplate(user.firstName, dashboardUrl)
            emailService.sendEmail(to, subject, htmlBody).catch((error) => logger.error('EMAIL_SERVICE', { meta: error }))
            httpResponse(req, res, 200, responseMessage.SUCCESS, {
                params
            })
        } catch (error) {
            httpError(_next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/login:
     *   post:
     *     tags: [Users]
     *     summary: Login user
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/Login'
     *     responses:
     *       200:
     *         description: Login successful
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 success:
     *                   type: boolean
     *                 statusCode:
     *                   type: integer
     *                 message:
     *                   type: string
     *                 data:
     *                   type: object
     *                   properties:
     *                     accessToken:
     *                       type: string
     *                     refreshToken:
     *                       type: string
     *                     user:
     *                       type: object
     *                       properties:
     *                         id:
     *                           type: string
     *                         firstName:
     *                           type: string
     *                         lastName:
     *                           type: string
     *                         email:
     *                           type: string
     *                         role:
     *                           type: string
     *                         onboardingDone:
     *                           type: integer
     *                         isVerified:
     *                           type: integer
     *                         timezone:
     *                           type: string
     *                         country:
     *                           type: string
     *                         hasPassword:
     *                           type: integer
     *                         loginMethod:
     *                           type: string
     *                         settings:
     *                           type: object
     *       401:
     *         description: Invalid credentials
     *       422:
     *         description: Validation error
     *       500:
     *         description: Internal server error
     */
    login: async (req, res, _next) => {
        try {
            const { body } = req
            const { error, value } = validateJoiSchema(validationLoginBody, body)
            if (error) {
                return httpError(_next, new Error(error), req, 422)
            }

            const { email, password } = value
            // * find user by email
            const user = await databaseService.findUserByEmail(email)

            // * validate password
            if (!user) {
                return httpError(_next, new Error(responseMessage.INVALID_CREDENTIALS), req, 401)
            }
            const isPasswordMatch = await quiker.comparePassword(password, user.password)
            if (!isPasswordMatch) {
                logger.audit('LOGIN_FAILED', { email, reason: 'Invalid password', ip: req.ip })
                return httpError(_next, new Error(responseMessage.INVALID_CREDENTIALS), req, 401)
            }

            if (Number(user.isAccountConfirmed) === 0) {
                logger.audit('LOGIN_FAILED_UNVERIFIED', { email, reason: 'Unverified email', ip: req.ip })
                return httpError(_next, new Error('Please verify your email before logging in. [Resend Link]'), req, 403)
            }

            logger.audit('USER_LOGIN', { userId: user.publicId, email: user.email, ip: req.ip })

            return await sendAuthResponse(req, res, user, 'password')
        } catch (error) {
            httpError(_next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/google-login:
     *   post:
     *     tags: [Users]
     *     summary: Google login/signup
     *     description: Authenticates a user using Google OAuth2 credential. If the user doesn't exist, a new account is created.
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required: [credential]
     *             properties:
     *               credential:
     *                 type: string
     *                 description: The ID token received from Google
     *     responses:
     *       200:
     *         description: Login successful
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 success:
     *                   type: boolean
     *                 statusCode:
     *                   type: integer
     *                 message:
     *                   type: string
     *                 data:
     *                   type: object
     *                   properties:
     *                     accessToken:
     *                       type: string
     *                     refreshToken:
     *                       type: string
     *                     user:
     *                       type: object
     *                       properties:
     *                         id:
     *                           type: string
     *                         firstName:
     *                           type: string
     *                         lastName:
     *                           type: string
     *                         email:
     *                           type: string
     *                         role:
     *                           type: string
     *                         onboardingDone:
     *                           type: integer
     *                         isVerified:
     *                           type: integer
     *                         timezone:
     *                           type: string
     *                         country:
     *                           type: string
     *                         hasPassword:
     *                           type: integer
     *                         loginMethod:
     *                           type: string
     *                         settings:
     *                           type: object
     *       401:
     *         description: Google authentication failed
     *       422:
     *         description: Validation error
     *       500:
     *         description: Internal server error
     */
    googleLogin: async (req, res, _next) => {
        try {
            const { body } = req
            const { error, value } = validateJoiSchema(validationGoogleLoginBody, body)
            if (error) {
                return httpError(_next, new Error(error), req, 422)
            }

            const client = new OAuth2Client(config.GOOGLE_CLIENT_ID)
            const ticket = await client.verifyIdToken({
                idToken: value.credential,
                audience: config.GOOGLE_CLIENT_ID
            })

            const googlePayload = ticket.getPayload()
            const { email, name, sub: googleId, picture, email_verified } = googlePayload

            let user = await databaseService.findUserByEmail(email)

            if (!user) {
                // Register new user via Google
                const googleName = name || ''
                const nameParts = googleName.split(' ')
                const firstName = nameParts[0] || 'User'
                const lastName = nameParts.slice(1).join(' ') || ''

                // Create a random dummy password and hash it
                const dummyPassword = quiker.generateRandumId()
                const encryptedPassword = await quiker.hashedPassword(dummyPassword)

                const registrationPayload = {
                    firstName,
                    lastName,
                    email,
                    googleId,
                    avatar: picture,
                    password: encryptedPassword,
                    hasPassword: 0,
                    isAccountConfirmed: email_verified !== false ? 1 : 0, // Mark as confirmed if Google verified
                    onboardingDone: 0,
                    role: EUserRole.USER,
                    lastLoginAt: dayjs().utc().toDate(),
                    consent: 1 // Implicitly given by using Google Auth
                }
                user = await databaseService.registerUser(registrationPayload)
                logger.audit('USER_REGISTERED_VIA_GOOGLE', { userId: user.publicId, email, ip: req.ip })
            } else {
                // Update existing user with googleId and mark as confirmed if not already
                const updates = {}
                if (!user.googleId) updates.googleId = googleId
                if (picture) updates.avatar = picture
                if (Number(user.isAccountConfirmed) === 0 && email_verified !== false) updates.isAccountConfirmed = 1

                if (Object.keys(updates).length > 0) {
                    await databaseService.updateUser(user.id, updates)
                    // Update local user object for token generation
                    if (updates.isAccountConfirmed) {
                        user.isAccountConfirmed = 1
                    }
                }
            }

            logger.audit('USER_LOGIN_VIA_GOOGLE', { userId: user.publicId, email: user.email, ip: req.ip })

            return await sendAuthResponse(req, res, user, 'google')
        } catch (error) {
            httpError(_next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/self:
     *   get:
     *     tags: [Users]
     *     summary: Get currently authenticated user details
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: User details retrieved
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 success:
     *                   type: boolean
     *                 statusCode:
     *                   type: integer
     *                 message:
     *                   type: string
     *                 data:
     *                   type: object
     *                   properties:
     *                     id:
     *                       type: string
     *                     firstName:
     *                       type: string
     *                     lastName:
     *                       type: string
     *                     email:
     *                       type: string
     *                     avatar:
     *                       type: string
     *                     role:
     *                       type: string
     *                     plan:
     *                       type: string
     *                     onboardingDone:
     *                       type: integer
     *                     isVerified:
     *                       type: integer
     *                     timezone:
     *                       type: string
     *                     country:
     *                       type: string
     *                     hasPassword:
     *                       type: integer
     *                     loginMethod:
     *                       type: string
     *                     settings:
     *                       type: object
     */
    selfIdentification: async (req, res, _next) => {
        try {
            const { authenticatedUser } = req
            const settings = await databaseService.findUserSettings(authenticatedUser.id)

            const user = {
                id: authenticatedUser.publicId,
                firstName: authenticatedUser.firstName,
                lastName: authenticatedUser.lastName,
                email: authenticatedUser.email,
                avatar: authenticatedUser.avatar,
                timezone: authenticatedUser.timezone,
                country: authenticatedUser.country,
                consent: Number(authenticatedUser.consent) === 1 ? 1 : 0,
                setBasicDetails: Number(authenticatedUser.setBasicDetails) === 1 ? 1 : 0,
                lastLoginAt: authenticatedUser.lastLoginAt,
                preferences: authenticatedUser.preferences,
                onboardingDone: Number(authenticatedUser.onboardingDone) === 1 ? 1 : 0,
                isVerified: Number(authenticatedUser.isAccountConfirmed) === 1 ? 1 : 0,
                role: authenticatedUser.role || 'user',
                googleId: authenticatedUser.googleId || null,
                hasPassword: Number(authenticatedUser.hasPassword) === 1 ? 1 : 0,
                loginMethod: authenticatedUser.googleId ? 'google' : 'password',
                settings: settings ? (({ id: _id, userId: _userId, ...s }) => s)(settings) : null
            }
            httpResponse(req, res, 200, responseMessage.SUCCESS, user)
        } catch (error) {
            httpError(_next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/logout:
     *   post:
     *     tags: [Users]
     *     summary: Logout user
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Logout successful
     */
    logout: async (req, res, next) => {
        try {
            // The refresh token stays in the database: the web app and the phone share it, so logging out of
            // one must not sign the other out. A password change or reset ends it everywhere.
            // signing out of a locked browser ends its lock too
            if (req.deviceLock) await deviceLockModel.remove(req.deviceLock.id)
            if (req.authenticatedUser) {
                logger.audit('USER_LOGOUT', { userId: req.authenticatedUser.publicId, email: req.authenticatedUser.email })
            }

            const DOMAIN = quiker.getDomainFromUrl(config.SERVER_URL)
            const clearCookieOptions = {
                path: '/api/v1',
                sameSite: 'lax',
                httpOnly: true,
                secure: config.ENV === EApplicationEnvionment.PRODUCTION
            }

            if (DOMAIN !== 'localhost') {
                clearCookieOptions.domain = DOMAIN
            }

            res.clearCookie('accessToken', clearCookieOptions).clearCookie('refreshToken', clearCookieOptions)
            httpResponse(req, res, 200, responseMessage.SUCCESS, null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/refresh-token:
     *   post:
     *     tags: [Users]
     *     summary: Refresh access token
     *     responses:
     *       200:
     *         description: Token refreshed
     *       401:
     *         description: Unauthorized
     *       500:
     *         description: Internal server error
     */
    refreshToken: async (req, res, next) => {
        try {
            // browsers send the cookie, the mobile app sends it in the body
            const refreshToken = req.cookies.refreshToken || req.body?.refreshToken

            // a browser with the app lock on holds its own refresh token, which names its lock
            const locked = refreshToken ? await lockedRefresh(res, refreshToken) : null
            if (locked) return httpResponse(req, res, 200, responseMessage.SUCCESS, { accessToken: locked })
            if (refreshToken) {
                const user = await databaseService.getRefreshToken(refreshToken)
                if (user) {
                    const DOMAIN = quiker.getDomainFromUrl(config.SERVER_URL)
                    let userId = null
                    let role = null
                    try {
                        const decryptedjwt = quiker.verifyToken(refreshToken, config.REFRESH_TOKEN.SECRET)
                        userId = decryptedjwt.userId
                        role = decryptedjwt.role
                    } catch {
                        userId = null
                    }

                    let newAccessToken = null
                    if (userId) {
                        newAccessToken = quiker.genrateToken({ userId: userId, role: role }, config.ACCESS_TOKEN.SECRET, config.ACCESS_TOKEN.EXPIRY)

                        const cookieOptions = {
                            path: '/api/v1',
                            sameSite: 'lax',
                            maxAge: 1000 * config.ACCESS_TOKEN.EXPIRY,
                            httpOnly: true,
                            secure: config.ENV === EApplicationEnvionment.PRODUCTION
                        }

                        if (DOMAIN !== 'localhost') {
                            cookieOptions.domain = DOMAIN
                        }

                        res.cookie('accessToken', newAccessToken, cookieOptions)
                    }
                    return httpResponse(req, res, 200, responseMessage.SUCCESS, { accessToken: newAccessToken })
                }
            }
            return httpError(next, new Error(responseMessage.UNAUTHORIZED), req, 401)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/forgot-password:
     *   post:
     *     tags: [Users]
     *     summary: Request password reset email
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/ForgotPassword'
     *     responses:
     *       200:
     *         description: Reset email sent
     *       404:
     *         description: User not found
     */
    forgotPassword: async (req, res, next) => {
        try {
            const { body } = req
            const { error, value } = validateJoiSchema(validationForgotPasswordBody, body)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }
            const { email } = value
            const user = await databaseService.findUserByEmail(email)
            if (!user) {
                return httpError(next, new Error(responseMessage.NOT_FOUND('User')), req, 404)
            }

            if (Number(user.isAccountConfirmed) === 0) {
                return httpError(next, new Error(responseMessage.ACCOUNT_CONFIRMATION_REQUIRED), req, 400)
            }

            const token = quiker.generateRandumId()
            const expiry = quiker.generateResetPasswordExpiry(15)

            // * update user
            await databaseService.updateUser(user.id, {
                passwordResetToken: token,
                passwordResetExpiry: expiry
            })

            // * send password reset email (professional HTML template)
            const resetlURL = `${config.FRONTEND_URL}/reset-password/${token}`
            const to = [email]
            const subject = 'Reset your Capistat password'
            const htmlBody = passwordResetTemplate(user.firstName, resetlURL)

            emailService.sendEmail(to, subject, htmlBody).catch((error) => logger.error('EMAIL_SERVICE', { meta: error }))

            httpResponse(req, res, 200, responseMessage.SUCCESS, null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/reset-password/{token}:
     *   post:
     *     tags: [Users]
     *     summary: Reset password using token
     *     parameters:
     *       - in: path
     *         name: token
     *         required: true
     *         schema: { type: string }
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/ResetPassword'
     *     responses:
     *       200:
     *         description: Password reset successful
     *       400:
     *         description: Invalid or expired token
     */
    resetPassword: async (req, res, next) => {
        try {
            const { body, params } = req
            const { token } = params
            const { error, value } = validateJoiSchema(validationResetPasswordBody, body)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }
            const user = await databaseService.findUserByPasswordResetToken(token)
            if (!user) {
                return httpError(next, new Error(responseMessage.NOT_FOUND('User')), req, 404)
            }

            if (Number(user.isAccountConfirmed) === 0) {
                return httpError(next, new Error(responseMessage.ACCOUNT_CONFIRMATION_REQUIRED), req, 400)
            }

            const { newPassword } = value

            const storedExpiry = user.passwordResetExpiry
            const currentExpiry = dayjs().valueOf()

            if (!storedExpiry) {
                return httpError(next, new Error(responseMessage.INVALID_REQUEST), req, 400)
            }
            if (currentExpiry > storedExpiry) {
                return httpError(next, new Error(responseMessage.PASSWORD_RESET_URL_EXPIRED), req, 400)
            }

            const hashedPassword = await quiker.hashedPassword(newPassword)

            // * update password reset token
            await databaseService.updateUser(user.id, {
                password: hashedPassword,
                passwordResetToken: '',
                passwordResetExpiry: null,
                refreshToken: null
            })
            await deviceLockModel.removeByUser(user.id)
            logger.audit('USER_PASSWORD_RESET', { userId: user.publicId, email: user.email })
            // * send email
            const to = [user.email]
            const subject = 'Your Capistat password was changed'
            const htmlBody = passwordChangedTemplate(user.firstName, `${config.FRONTEND_URL}/forgot-password`)
            emailService.sendEmail(to, subject, htmlBody).catch((error) => {
                logger.error('EMAIL_SERVICE', { meta: error })
            })
            httpResponse(req, res, 200, responseMessage.SUCCESS, null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/change-password:
     *   post:
     *     tags: [Users]
     *     summary: Change password for authenticated user
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             $ref: '#/components/schemas/ChangePassword'
     *     responses:
     *       200:
     *         description: Password changed successfully
     */
    changePassword: async (req, res, next) => {
        try {
            const { body, authenticatedUser } = req
            const { error, value } = validateJoiSchema(validationChangePasswordBody, body)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }
            const { oldPassword, newPassword } = value

            const user = await databaseService.findUserById(authenticatedUser.id)
            if (!user) {
                return httpError(next, new Error(responseMessage.NOT_FOUND('User')), req, 404)
            }

            if (Number(user.hasPassword) === 1) {
                if (!oldPassword) {
                    return httpError(next, new Error(responseMessage.OLD_PASSWORD_REQUIRED), req, 400)
                }
                const isPasswordMatch = await quiker.comparePassword(oldPassword, user.password)
                if (!isPasswordMatch) {
                    return httpError(next, new Error(responseMessage.INVALID_OLD_PASSWORD), req, 400)
                }

                if (newPassword === oldPassword) {
                    return httpError(next, new Error(responseMessage.PASSWORD_MATCHING_WITH_OLD_PASSWORD), req, 400)
                }
            }
            const hashedPassword = await quiker.hashedPassword(newPassword)
            // a new refresh token ends the other sessions; this one carries on with it
            const tokens = await startSession(res, user, { password: hashedPassword, hasPassword: 1 }, true)
            logger.audit('USER_PASSWORD_CHANGED', { userId: user.publicId, email: user.email })
            // * send email
            const to = [user.email]
            const subject = 'Your Capistat password was changed'
            const htmlBody = passwordChangedTemplate(user.firstName, `${config.FRONTEND_URL}/forgot-password`)
            emailService.sendEmail(to, subject, htmlBody).catch((error) => {
                logger.error('EMAIL_SERVICE', { meta: error })
            })
            httpResponse(req, res, 200, responseMessage.SUCCESS, tokens)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/resend-verification:
     *   post:
     *     tags: [Users]
     *     summary: Resend verification email
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             properties:
     *               email:
     *                 type: string
     *     responses:
     *       200:
     *         description: Verification email sent
     */
    resendVerification: async (req, res, next) => {
        try {
            const { body } = req
            const { error, value } = validateJoiSchema(validationResendVerificationBody, body)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }
            const { email } = value
            const user = await databaseService.findUserByEmail(email)
            if (!user) {
                return httpError(next, new Error(responseMessage.NOT_FOUND('User')), req, 404)
            }

            if (Number(user.isAccountConfirmed) === 1) {
                return httpError(next, new Error(responseMessage.ACCOUNT_ALREADY_CONFIRMED), req, 400)
            }

            const token = quiker.generateRandumId()
            const code = quiker.generateOtp(6)

            await databaseService.updateUser(user.id, {
                accountConfirmationToken: token,
                accountConfirmationCode: code
            })

            const confirmationalURL = `${config.FRONTEND_URL}/confirmation/${token}?code=${code}`
            const to = [email]
            const subject = 'Verify your Capistat account'
            const htmlBody = accountVerificationTemplate(user.firstName, confirmationalURL)

            emailService.sendEmail(to, subject, htmlBody).catch((error) => logger.error('EMAIL_SERVICE', { meta: error }))

            httpResponse(req, res, 200, responseMessage.SUCCESS, null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/avatar:
     *   put:
     *     tags: [Users]
     *     summary: Upload or update user avatar (multipart/form-data)
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         multipart/form-data:
     *           schema:
     *             type: object
     *             properties:
     *               avatar:
     *                 type: string
     *                 format: binary
     *     responses:
     *       200:
     *         description: Avatar updated successfully
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 data:
     *                   type: object
     *                   properties:
     *                     avatar:
     *                       type: string
     *       400:
     *         description: No file uploaded or invalid file type
     *       500:
     *         description: Internal server error
     */
    updateAvatar: async (req, res, next) => {
        try {
            const { authenticatedUser } = req

            if (!req.file) {
                return httpError(next, new Error('No file uploaded'), req, 400)
            }

            // Build a relative URL served by express.static from /public
            const avatarPath = `uploads/avatars/${req.file.filename}`

            await databaseService.updateUser(authenticatedUser.id, { avatar: avatarPath })
            logger.audit('USER_AVATAR_UPDATED', { userId: authenticatedUser.publicId, email: authenticatedUser.email })

            httpResponse(req, res, 200, responseMessage.SUCCESS, { avatar: avatarPath })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/hard-reset:
     *   post:
     *     tags: [Users]
     *     summary: Perform a hard reset of user account data
     *     description: This operation will permanently delete all user data (accounts, transactions, categories, etc.) except for the user profile itself.
     *     security:
     *       - cookieAuth: []
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - password
     *             properties:
     *               password:
     *                 type: string
     *                 format: password
     *                 description: User's current password for verification
     *     responses:
     *       200:
     *         description: Account reset successful
     *       401:
     *         description: Invalid password
     *       422:
     *         description: Validation error
     *       500:
     *         description: Internal server error
     */
    hardReset: async (req, res, next) => {
        try {
            const { body, authenticatedUser } = req
            const { error, value } = validateJoiSchema(validationHardResetBody, body)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const { password } = value

            // Verify password
            const isPasswordMatch = await quiker.comparePassword(password, authenticatedUser.password)
            if (!isPasswordMatch) {
                return httpError(next, new Error(responseMessage.INVALID_OLD_PASSWORD), req, 401)
            }

            await databaseService.hardResetUser(authenticatedUser.id)
            logger.audit('USER_HARD_RESET', { userId: authenticatedUser.publicId, email: authenticatedUser.email })

            httpResponse(req, res, 200, responseMessage.SUCCESS, null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    deleteAccount: async (req, res, next) => {
        try {
            const { body, authenticatedUser } = req
            const { error, value } = validateJoiSchema(validationHardResetBody, body)
            if (error) {
                return httpError(next, new Error(error), req, 422)
            }

            const isPasswordMatch = await quiker.comparePassword(value.password, authenticatedUser.password)
            if (!isPasswordMatch) {
                return httpError(next, new Error(responseMessage.INVALID_OLD_PASSWORD), req, 401)
            }

            // every table that holds user data cascades from users, so one delete removes it all
            await databaseService.deleteUserAccount(authenticatedUser.id)
            logger.audit('USER_ACCOUNT_DELETED', { userId: authenticatedUser.publicId, email: authenticatedUser.email })

            const clearCookieOptions = {
                path: '/api/v1',
                sameSite: 'lax',
                httpOnly: true,
                secure: config.ENV === EApplicationEnvionment.PRODUCTION
            }
            const DOMAIN = quiker.getDomainFromUrl(config.SERVER_URL)
            if (DOMAIN !== 'localhost') {
                clearCookieOptions.domain = DOMAIN
            }
            res.clearCookie('accessToken', clearCookieOptions).clearCookie('refreshToken', clearCookieOptions)
            httpResponse(req, res, 200, responseMessage.SUCCESS, null)
        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    exportData: async (req, res, next) => {
        try {
            const authenticatedUser = req.authenticatedUser
            const format = req.query.format || 'json' // 'json' or 'csv'
            
            // Check verification or googleId
            if (!authenticatedUser.isAccountConfirmed && !authenticatedUser.googleId) {
                return httpResponse(req, res, 403, 'Please verify your email address to export data.', null)
            }

            // Immediately send success response
            httpResponse(req, res, 200, 'Export initiated. You will receive an email shortly.', null)

            // Continue processing in background
            setImmediate(async () => {
                try {
                    const data = await databaseService.exportUserData(authenticatedUser.id)
                    
                    const archive = new ZipArchive({
                        zlib: { level: 9 }
                    })
                    
                    const stream = new PassThrough()
                    
                    const buffers = []
                    stream.on('data', (data) => buffers.push(data))
                    
                    stream.on('end', async () => {
                        const zipBuffer = Buffer.concat(buffers)
                        const attachments = [
                            {
                                filename: `export_${dayjs().format('YYYY_MM_DD')}.zip`,
                                content: zipBuffer
                            }
                        ]
                        
                        await emailService.sendEmail(
                            authenticatedUser.email,
                            'Your Data Export from Capistat',
                            `<p>Hello ${authenticatedUser.firstName || ''},</p><p>Please find attached your requested data export.</p>`,
                            null,
                            attachments
                        )
                        
                        await databaseService.logExport(authenticatedUser.id, 'settings_page', format)
                        logger.audit('USER_DATA_EXPORTED', { userId: authenticatedUser.publicId, format })
                    })
                    
                    archive.pipe(stream)
                    
                    if (format === 'csv') {
                        for (const [key, rows] of Object.entries(data)) {
                            if (rows && rows.length > 0) {
                                archive.append(toCsv(rows), { name: `${key}.csv` })
                            } else {
                                archive.append('', { name: `${key}.csv` })
                            }
                        }
                    } else {
                        archive.append(JSON.stringify(data, null, 2), { name: 'export.json' })
                    }
                    
                    await archive.finalize()
                    
                } catch (err) {
                    logger.error('EXPORT_BACKGROUND_ERROR', { error: err.message })
                }
            })

        } catch (error) {
            httpError(next, error, req, 500)
        }
    },

    /**
     * @openapi
     * /users/storage-stats:
     *   get:
     *     tags: [Users]
     *     summary: Get system metrics and storage stats for the user
     *     security:
     *       - cookieAuth: []
     *     responses:
     *       200:
     *         description: Storage stats retrieved successfully
     */
    storageStats: async (req, res, next) => {
        try {
            const { authenticatedUser } = req
            
            const transactionsCount = await databaseService.countTransactions(authenticatedUser.id, {})
            const partiesCount = await databaseService.countParties(authenticatedUser.id)
            
            httpResponse(req, res, 200, responseMessage.SUCCESS, {
                transactions: transactionsCount,
                parties: partiesCount,
                usagePercent: 2, // Dummy static or computed value
            })
        } catch (error) {
            httpError(next, error, req, 500)
        }
    }
}
