import swaggerJSDoc from 'swagger-jsdoc'
import config from './config.js'

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'JS Backend API',
            version: '1.0.0',
            description: 'Production-grade API for financial management',
            contact: {
                name: 'API Support',
                email: 'support@example.com'
            }
        },
        servers: [
            {
                url: `http://localhost:${config.PORT}/api/v1`,
                description: 'Development server'
            }
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT'
                },
                cookieAuth: {
                    type: 'apiKey',
                    in: 'cookie',
                    name: 'accessToken'
                }
            },
            schemas: {
                Register: {
                    type: 'object',
                    required: ['name', 'email', 'phone', 'password', 'consent'],
                    properties: {
                        name: { type: 'string', minLength: 3, maxLength: 72 },
                        email: { type: 'string', format: 'email' },
                        phone: { type: 'string', minLength: 4, maxLength: 20 },
                        password: { type: 'string', minLength: 8, maxLength: 72 },
                        consent: { type: 'boolean', enum: [true] }
                    }
                },
                Login: {
                    type: 'object',
                    required: ['email', 'password'],
                    properties: {
                        email: { type: 'string', format: 'email' },
                        password: { type: 'string', minLength: 8, maxLength: 72 }
                    }
                },
                Transaction: {
                    type: 'object',
                    required: ['date', 'accountId', 'type', 'amount', 'title'],
                    properties: {
                        date: { type: 'string', format: 'date-time' },
                        accountId: { type: 'string' },
                        type: { type: 'string', enum: ['expense', 'income', 'transfer', 'debt', 'repayment'] },
                        amount: { type: 'number', minimum: 0 },
                        title: { type: 'string', minLength: 2, maxLength: 100 },
                        description: { type: 'string', maxLength: 500 },
                        categoryId: { type: 'string' },
                        partyId: { type: 'string' },
                        targetAccountId: { type: 'string' },
                        notes: { type: 'string', maxLength: 500 },
                        tags: { type: 'array', items: { type: 'string' } },
                        billUrl: { type: 'string', format: 'uri' },
                        loanId: { type: 'string' },
                        recurringId: { type: 'string' },
                        debtType: { type: 'string' },
                        dueDate: { type: 'string', format: 'date' },
                        interestRate: { type: 'number', default: 0 },
                        pendingStatus: { type: 'boolean' }
                    }
                },
                Account: {
                    type: 'object',
                    required: ['name', 'type'],
                    properties: {
                        name: { type: 'string', minLength: 3, maxLength: 72 },
                        type: { type: 'string', enum: ['BANK', 'CASH', 'CREDIT_CARD', 'INVESTMENT', 'BUSINESS', 'WALLET'] },
                        accountNumber: { type: 'string' },
                        balance: { type: 'number', default: 0 },
                        currency: { type: 'string', default: 'INR' },
                        creditLimit: { type: 'number', default: 0 },
                        isActive: { type: 'boolean', default: true },
                        isDefault: { type: 'boolean', default: false },
                        billGenerationDate: { type: 'string', format: 'date' },
                        dueDate: { type: 'string', format: 'date' },
                        statementDay: { type: 'number', minimum: 1, maximum: 31 },
                        dueDay: { type: 'number', minimum: 1, maximum: 31 }
                    }
                },
                Category: {
                    type: 'object',
                    required: ['name', 'type'],
                    properties: {
                        name: { type: 'string', minLength: 2, maxLength: 72 },
                        type: { type: 'string', enum: ['INCOME', 'EXPENSE', 'TRANSFER'] },
                        parentId: { type: 'string', nullable: true },
                        icon: { type: 'string' }
                    }
                },
                Party: {
                    type: 'object',
                    required: ['name', 'relation'],
                    properties: {
                        name: { type: 'string', minLength: 3, maxLength: 72 },
                        relation: { type: 'string', enum: ['FRIEND', 'FAMILY', 'VENDOR', 'CLIENT'] },
                        netDebt: { type: 'number', default: 0 }
                    }
                },
                Loan: {
                    type: 'object',
                    required: ['partyId', 'accountId', 'amount', 'type', 'date'],
                    properties: {
                        partyId: { type: 'string' },
                        accountId: { type: 'string' },
                        amount: { type: 'number', minimum: 1 },
                        type: { type: 'string', enum: ['BORROWED', 'LENT'] },
                        date: { type: 'string', format: 'date' },
                        interestRate: { type: 'number', default: 0 },
                        dueDate: { type: 'string', format: 'date', nullable: true }
                    }
                },
                FormalLoan: {
                    type: 'object',
                    required: ['bankName', 'loanType', 'principal', 'interestRate', 'tenureMonths', 'startDate'],
                    properties: {
                        bankName: { type: 'string', minLength: 2, maxLength: 100 },
                        loanType: { type: 'string', enum: ['HOME', 'CAR', 'PERSONAL', 'EDUCATION', 'BUSINESS', 'OTHER'] },
                        principal: { type: 'number', minimum: 1 },
                        interestRate: { type: 'number', minimum: 0 },
                        tenureMonths: { type: 'number', minimum: 1 },
                        startDate: { type: 'string', format: 'date' },
                        associatedAccountId: { type: 'string', nullable: true }
                    }
                },
                Budget: {
                    type: 'object',
                    required: ['categoryId', 'amount'],
                    properties: {
                        categoryId: { type: 'string' },
                        amount: { type: 'number', minimum: 1, maximum: 100000000 },
                        period: { type: 'string', enum: ['Weekly', 'Monthly', 'Quarterly', 'Yearly'], default: 'Monthly' },
                        alertThreshold: { type: 'number', minimum: 1, maximum: 100, default: 80 },
                        rollover: { type: 'boolean', default: false },
                        notes: { type: 'string', maxLength: 250, nullable: true }
                    }
                },
                Recurring: {
                    type: 'object',
                    required: ['title', 'amount', 'type', 'frequency', 'startDate', 'accountId'],
                    properties: {
                        title: { type: 'string', minLength: 3, maxLength: 100 },
                        amount: { type: 'number', minimum: 1 },
                        type: { type: 'string', enum: ['INCOME', 'EXPENSE', 'TRANSFER'] },
                        frequency: { type: 'string', enum: ['DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'] },
                        startDate: { type: 'string', format: 'date' },
                        categoryId: { type: 'string', nullable: true },
                        accountId: { type: 'string' },
                        toAccountId: { type: 'string', nullable: true },
                        entryType: { type: 'string', enum: ['auto', 'manual'], default: 'auto' },
                        notes: { type: 'string', maxLength: 250, nullable: true }
                    }
                },
                Asset: {
                    type: 'object',
                    required: ['name', 'type', 'currentValue'],
                    properties: {
                        name: { type: 'string', minLength: 2, maxLength: 100 },
                        type: { type: 'string', enum: ['CASH', 'BANK', 'INVESTMENT', 'REAL_ESTATE', 'VEHICLE', 'GOLD', 'OTHER'] },
                        currentValue: { type: 'number', minimum: 0 },
                        initialValue: { type: 'number', minimum: 0 },
                        acquiredAt: { type: 'string', format: 'date' },
                        description: { type: 'string', maxLength: 500, nullable: true }
                    }
                },
                Subscription: {
                    type: 'object',
                    required: ['plan'],
                    properties: {
                        plan: { type: 'string', enum: ['basic', 'pro'] },
                        period: { type: 'string', enum: ['monthly', 'yearly'], nullable: true }
                    }
                },
                OnboardingComplete: {
                    type: 'object',
                    required: ['preferences'],
                    properties: {
                        preferences: {
                            type: 'object',
                            required: ['language', 'currency', 'dateFormat', 'decimalPlaces', 'theme', 'accentColor', 'fiscalYear'],
                            properties: {
                                language: { type: 'string', enum: ['en', 'hi'] },
                                currency: { type: 'string', enum: ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'SGD', 'AED', 'CNY'] },
                                dateFormat: { type: 'string', enum: ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'YYYY/MM/DD', 'DD-MM-YYYY'] },
                                decimalPlaces: { type: 'integer', minimum: 0, maximum: 4 },
                                theme: { type: 'string', enum: ['dark', 'light', 'system'] },
                                accentColor: { type: 'string', enum: ['lightblue', 'tomato', 'orange', 'mint', 'brown', 'purple', 'green', 'pink'] },
                                fiscalYear: { type: 'string', enum: ['APR-MAR', 'JAN-DEC'] }
                            }
                        },
                        account: {
                            type: 'object',
                            nullable: true,
                            properties: {
                                name: { type: 'string', minLength: 3, maxLength: 72 },
                                type: { type: 'string', enum: ['BANK', 'CREDIT_CARD', 'INVESTMENT', 'WALLET'] },
                                accountNumber: { type: 'string' },
                                balance: { type: 'number', minimum: 0 }
                            }
                        },
                        activateTrial: { type: 'boolean', default: false }
                    }
                },

                FormalLoanEMIPay: {
                    type: 'object',
                    required: ['scheduleId', 'accountId'],
                    properties: {
                        scheduleId: { type: 'string' },
                        accountId: { type: 'string' }
                    }
                },
                FormalLoanPrepay: {
                    type: 'object',
                    required: ['loanId', 'amount', 'accountId', 'date'],
                    properties: {
                        loanId: { type: 'string' },
                        amount: { type: 'number', minimum: 1 },
                        accountId: { type: 'string' },
                        date: { type: 'string', format: 'date' }
                    }
                },
                FormalLoanSimulate: {
                    type: 'object',
                    required: ['loanId', 'extraAmount'],
                    properties: {
                        loanId: { type: 'string' },
                        extraAmount: { type: 'number', minimum: 1 }
                    }
                },
                AccountUpdate: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', minLength: 3, maxLength: 72 },
                        isActive: { type: 'boolean' },
                        isDefault: { type: 'boolean' },
                        accountNumber: { type: 'string' },
                        balance: { type: 'number' },
                        creditLimit: { type: 'number' },
                        statementDay: { type: 'number', minimum: 1, maximum: 31 },
                        dueDay: { type: 'number', minimum: 1, maximum: 31 }
                    }
                },
                CategoryUpdate: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', minLength: 2, maxLength: 72 },
                        type: { type: 'string', enum: ['INCOME', 'EXPENSE', 'TRANSFER'] },
                        parentId: { type: 'string', nullable: true },
                        icon: { type: 'string' }
                    }
                },
                PartyUpdate: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', minLength: 3, maxLength: 72 },
                        relation: { type: 'string', enum: ['FRIEND', 'FAMILY', 'VENDOR', 'CLIENT'] },
                        netDebt: { type: 'number' }
                    }
                },
                TransactionUpdate: {
                    type: 'object',
                    properties: {
                        date: { type: 'string', format: 'date-time' },
                        amount: { type: 'number', minimum: 0 },
                        title: { type: 'string', minLength: 2, maxLength: 100 },
                        description: { type: 'string', maxLength: 500 },
                        categoryId: { type: 'string' },
                        partyId: { type: 'string' },
                        notes: { type: 'string', maxLength: 500 },
                        tags: { type: 'array', items: { type: 'string' } },
                        billUrl: { type: 'string', format: 'uri' },
                        pendingStatus: { type: 'boolean' }
                    }
                },
                LoanUpdate: {
                    type: 'object',
                    properties: {
                        amount: { type: 'number', minimum: 1 },
                        date: { type: 'string', format: 'date' },
                        interestRate: { type: 'number' },
                        dueDate: { type: 'string', format: 'date', nullable: true },
                        accountId: { type: 'string' },
                        partyId: { type: 'string' },
                        type: { type: 'string', enum: ['BORROWED', 'LENT'] }
                    }
                },
                FormalLoanUpdate: {
                    type: 'object',
                    properties: {
                        bankName: { type: 'string', minLength: 2, maxLength: 100 },
                        interestRate: { type: 'number', minimum: 0 },
                        tenureMonths: { type: 'number', minimum: 1 }
                    }
                },
                BudgetUpdate: {
                    type: 'object',
                    properties: {
                        amount: { type: 'number', minimum: 1, maximum: 100000000 },
                        period: { type: 'string', enum: ['Weekly', 'Monthly', 'Quarterly', 'Yearly'] },
                        alertThreshold: { type: 'number', minimum: 1, maximum: 100 },
                        rollover: { type: 'boolean' },
                        notes: { type: 'string', maxLength: 250, nullable: true }
                    }
                },
                RecurringUpdate: {
                    type: 'object',
                    properties: {
                        title: { type: 'string', minLength: 3, maxLength: 100 },
                        amount: { type: 'number', minimum: 1 },
                        frequency: { type: 'string', enum: ['DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'] },
                        notes: { type: 'string', maxLength: 250, nullable: true }
                    }
                },
                AssetUpdate: {
                    type: 'object',
                    properties: {
                        name: { type: 'string', minLength: 2, maxLength: 100 },
                        currentValue: { type: 'number', minimum: 0 },
                        initialValue: { type: 'number', minimum: 0 },
                        acquiredAt: { type: 'string', format: 'date' },
                        description: { type: 'string', maxLength: 500, nullable: true }
                    }
                },
                ForgotPassword: {
                    type: 'object',
                    required: ['email'],
                    properties: {
                        email: { type: 'string', format: 'email' }
                    }
                },
                ResetPassword: {
                    type: 'object',
                    required: ['newPassword'],
                    properties: {
                        newPassword: { type: 'string', minLength: 8, maxLength: 72 }
                    }
                },
                ChangePassword: {
                    type: 'object',
                    required: ['oldPassword', 'newPassword'],
                    properties: {
                        oldPassword: { type: 'string', minLength: 8, maxLength: 72 },
                        newPassword: { type: 'string', minLength: 8, maxLength: 72 }
                    }
                },
                Settings: {
                    type: 'object',
                    properties: {
                        language: { type: 'string', enum: ['en', 'hi'] },
                        currency: { type: 'string', enum: ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'SGD', 'AED', 'CNY'] },
                        dateFormat: { type: 'string', enum: ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'YYYY/MM/DD', 'DD-MM-YYYY'] },
                        decimalPlaces: { type: 'integer', minimum: 0, maximum: 4 },
                        theme: { type: 'string', enum: ['dark', 'light', 'system'] },
                        accentColor: { type: 'string', enum: ['lightblue', 'tomato', 'orange', 'mint', 'brown', 'purple', 'green', 'pink'] },
                        fiscalYear: { type: 'string', enum: ['APR-MAR', 'JAN-DEC'] },
                        timezone: { type: 'string' },
                        country: { type: 'string' }
                    }
                },
                Error: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: false },
                        message: { type: 'string' },
                        errors: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    field: { type: 'string' },
                                    message: { type: 'string' }
                                }
                            }
                        },
                        trace: { type: 'string' }
                    }
                }
            }
        },
        security: [
            {
                cookieAuth: []
            }
        ]
    },
    apis: ['./src/router/*.js', './src/controller/*.js']
}

const swaggerSpec = swaggerJSDoc(options)

export default swaggerSpec
