import responseMessage from '../constant/responseMessage.js'
import config from '../config/config.js'
import { EApplicationEnvionment } from '../constant/application.js'
import logger from './logger.js'

const errorObject = (error, req, errorStatusCode = 500) => {
    const errorObj = {
        success: false,
        statusCode: errorStatusCode,
        request: {
            ip: req.ip || null,
            method: req.method,
            url: req.originalUrl
        },
        message: error instanceof Error ? error.message || responseMessage.ERROR : typeof error === 'string' ? error : responseMessage.ERROR,
        data: error,
        trace: error instanceof Error ? { error: error.stack } : null
    }

    // Log based on status code
    const logMessage = `Response Error: ${errorObj.message}`
    if (errorStatusCode >= 500) {
        logger.error(logMessage, { meta: errorObj })
    } else {
        logger.warn(logMessage, { meta: errorObj })
    }

    // Production env check
    if (config.ENV === EApplicationEnvionment.PRODUCTION) {
        delete errorObj.request.ip
        delete errorObj.trace
        errorObj.data = null

        // Generic message for 500 errors in production
        if (errorStatusCode === 500) {
            errorObj.message = responseMessage.ERROR
        }
    }
    return errorObj
}

/** `clientStatus` marks a refusal the user should read, whatever status the caller assumed. */
export default (nextFunction, error, req, errorStatusCode = 500) => nextFunction(errorObject(error, req, error?.clientStatus || errorStatusCode))
