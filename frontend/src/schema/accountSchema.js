import { z } from 'zod';

const ACCOUNT_TYPES = ['CASH', 'BANK', 'CREDIT_CARD', 'INVESTMENT', 'WALLET'];
const ACCOUNT_NUMBER_TYPES = ['BANK', 'CREDIT_CARD']; // types that require account number

export default {
  addAccountSchema: z
    .object({
      type: z.enum(ACCOUNT_TYPES, {
        errorMap: () => ({ message: 'Invalid account type' }),
      }),
      name: z
        .string()
        .min(2, { message: 'Name must be at least 2 characters' })
        .max(50, { message: 'Name must be at most 50 characters' }),
      accountNumber: z.string().optional(),
      isActive: z
        .preprocess(
          (v) => (v === undefined || v === null ? 1 : Number(v)),
          z.number().int().min(0).max(1),
        )
        .optional(),
      isDefault: z
        .preprocess(
          (v) => (v === undefined || v === null ? 0 : Number(v)),
          z.number().int().min(0).max(1),
        )
        .optional(),
      balance: z.preprocess(
        (v) => (v === '' || v === undefined || v === null ? 0 : Number(v)),
        z
          .number({ invalid_type_error: 'Balance must be a number' })
          .min(0, { message: 'Balance cannot be negative' }),
      ),
      creditLimit: z.preprocess(
        (v) => (v === '' || v === undefined || v === null ? 0 : Number(v)),
        z
          .number({ invalid_type_error: 'Credit limit must be a number' })
          .min(0, { message: 'Credit limit cannot be negative' }),
      ),
      statementDay: z.preprocess(
        (v) =>
          v === '' || v === undefined || v === null ? undefined : Number(v),
        z.number().min(1).max(31).optional(),
      ),
      dueDay: z.preprocess(
        (v) =>
          v === '' || v === undefined || v === null ? undefined : Number(v),
        z.number().min(1).max(31).optional(),
      ),
      investedAmount: z
        .preprocess(
          (v) => (v === '' || v === undefined || v === null ? 0 : Number(v)),
          z
            .number({ invalid_type_error: 'Invested amount must be a number' })
            .min(0, { message: 'Invested amount cannot be negative' }),
        )
        .optional(),
      currentAmount: z
        .preprocess(
          (v) => (v === '' || v === undefined || v === null ? 0 : Number(v)),
          z
            .number({ invalid_type_error: 'Current amount must be a number' })
            .min(0, { message: 'Current amount cannot be negative' }),
        )
        .optional(),
      creditCardType: z.preprocess(
        (v) => (v === '' ? undefined : v),
        z.enum(['VISA', 'RUPAY', 'MASTERCARD']).optional().nullable(),
      ),
    })
    .superRefine((data, ctx) => {
      // Account name cannot be cash for non-CASH accounts
      if (data.type !== 'CASH' && data.name.trim().toLowerCase() === 'cash') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['name'],
          message: 'Account name can not be cash for this account type',
        });
      }

      // Account number required for BANK and CREDIT_CARD
      if (ACCOUNT_NUMBER_TYPES.includes(data.type)) {
        if (!data.accountNumber || data.accountNumber.trim().length !== 4) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['accountNumber'],
            message:
              'Account number must be exactly 4 digits for Bank / Credit Card',
          });
        }
      }

      // creditCardType required for CREDIT_CARD
      if (data.type === 'CREDIT_CARD') {
        if (!data.creditCardType) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['creditCardType'],
            message: 'Credit card type is required',
          });
        }
      }

      // Account number max length for other types
      if (data.accountNumber && data.accountNumber.length > 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['accountNumber'],
          message: 'Account number must be at most 4 digits',
        });
      }

      // Mutual dependency for statementDay and dueDay
      if (data.type === 'CREDIT_CARD') {
        const hasStatementDay =
          data.statementDay !== undefined && data.statementDay !== null;
        const hasDueDay = data.dueDay !== undefined && data.dueDay !== null;

        if (hasStatementDay && !hasDueDay) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['dueDay'],
            message: 'Due day is required if Statement day is provided',
          });
        } else if (!hasStatementDay && hasDueDay) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['statementDay'],
            message: 'Statement day is required if Due day is provided',
          });
        }
      }
    }),

  amountSchema: z.object({
    amount: z.preprocess(
      (v) => (v === '' || v === undefined || v === null ? 0 : Number(v)),
      z
        .number({ invalid_type_error: 'Amount must be a number' })
        .min(1, { message: 'Amount must be at least 1' })
        .max(10000000, { message: 'Amount too large' }),
    ),
    toAccountId: z.string().min(1, { message: 'Target account is required' }),
  }),

  assetSchema: z.object({
    name: z.string().min(2, 'Title must be at least 2 characters'),
    type: z.enum(['GOLD', 'SILVER', 'VEHICLE', 'REAL_ESTATE']),
    currentValue: z
      .string()
      .min(1, 'Enter a valid market value')
      .refine(
        (val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0,
        'Enter a valid market value',
      ),
    initialValue: z
      .string({ required_error: 'Enter initial cost' })
      .min(1, 'Enter initial cost')
      .refine(
        (val) => !isNaN(parseFloat(val)) && parseFloat(val) >= 0,
        'Enter a valid cost',
      ),
    acquiredAt: z
      .date()
      .max(
        new Date(new Date().setHours(23, 59, 59, 999)),
        'Date cannot be in the future',
      ),
    description: z.string().max(250, 'Notes are too long (max 250)').optional(),
    associatedAccountId: z.any().optional(),
  }),
};
